import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import type {
  AdjustRoadmapResponseDto,
  AdjustedRoadmapDto,
  NextTopicDto,
  ResourceContentDto,
  ResourceProgressDto,
  ResourceStatus,
  RoadmapDetailDto,
  RoadmapListItemDto,
  RoadmapProgressDto,
  TargetArea,
  ToggleTopicResponseDto,
  TopicKind,
  TopicNoteDto,
  UpdateResourceProgressRequestDto,
  WizardAnswers,
} from '@estudeai/shared-types';
import {
  WEEKLY_HOURS,
  findTrack,
  stepProgress,
  trackLabel,
} from '@estudeai/shared-types';
import { AchievementService } from '../achievements/achievement.service';
import { EventsService } from '../events/events.service';
import { LinkCheckService } from '../links/link-check.service';
import { Roadmap } from './entities/roadmap.entity';
// A entidade se chama Module (ARCHITETURE.md §4); o alias evita ler como o
// decorator @Module do Nest, mesmo padrão de roadmap.module.ts.
import { Module as ModuleEntity } from './entities/module.entity';
import { Resource } from './entities/resource.entity';
import { Topic } from './entities/topic.entity';
import { buildAdjustmentPlan } from './roadmap-adjust.validator';

/** Ordem do andamento: o status de um recurso só anda para a direita. */
const STATUS_RANK: Record<ResourceStatus, number> = {
  not_started: 0,
  in_progress: 1,
  completed: 2,
};

/** Linha da consulta do "continuar de onde parou". */
interface NextTopicRow {
  roadmapId: string;
  id: string;
  title: string;
  moduleTitle: string;
}

/** Linha crua da query agregada da lista (COUNT volta como string no pg). */
interface RoadmapListRow {
  id: string;
  targetArea: RoadmapListItemDto['targetArea'];
  trackSlug: string | null;
  status: RoadmapListItemDto['status'];
  createdAt: Date;
  totalTopics: string;
  completedTopics: string;
}

/**
 * O que `applyAdjustment` devolve internamente: a resposta do endpoint MAIS a
 * lista de tópicos que precisam de recursos novos (Etapa 8).
 *
 * O segundo campo não faz parte do contrato com o frontend — é recado de um
 * service para o outro, e o `RoadmapAdjustService` o consome sem repassar. Por
 * isso o tipo mora aqui, e não em `@estudeai/shared-types`.
 */
export interface AppliedAdjustment {
  response: AdjustRoadmapResponseDto;
  topicsNeedingResources: { id: string; title: string }[];
}

/**
 * O que `createFrom` precisa para criar o roadmap de um usuário: o conteúdo já
 * decidido, venha de onde vier. Um `RoadmapResponseDto` (forma do Gemini) cabe
 * aqui sem conversão; a geração por trilha curada preenche também os campos
 * opcionais.
 */
export interface RoadmapDraft {
  targetArea: TargetArea;
  justification: string;
  /** Trilha curada de origem e as respostas que a recortaram. */
  trackSlug?: string;
  answers?: WizardAnswers;
  modules: {
    title: string;
    description: string;
    order: number;
    topics: {
      title: string;
      order: number;
      /** Ausente = tópico comum. */
      kind?: TopicKind;
      description?: string;
      estimatedHours?: number;
      /** true = habilidade que a pessoa declarou já dominar. */
      isCompleted?: boolean;
      trackTopicId?: string;
      resources?: ResourceContentDto[];
    }[];
  }[];
}

/**
 * FR-03.2 / FR-03.3 — instâncias de roadmap do usuário e seu progresso.
 *
 * Responsabilidade única, no mesmo espírito que separa RoadmapCacheService de
 * RoadmapAiService: aqui não se sabe nada sobre Gemini nem sobre cache. O
 * RoadmapService orquestra — obtém o conteúdo (molde) e manda copiar aqui.
 *
 * Ownership é responsabilidade DESTE service, não do controller: assim toda
 * porta de entrada (inclusive as da Etapa 7) passa pela mesma checagem.
 */
@Injectable()
export class UserRoadmapService {
  constructor(
    @InjectRepository(Roadmap)
    private readonly roadmaps: Repository<Roadmap>,
    @InjectRepository(Topic)
    private readonly topics: Repository<Topic>,
    @InjectRepository(Resource)
    private readonly resources: Repository<Resource>,
    /** Opcional só para os testes de unidade; o módulo sempre fornece. */
    @Optional() private readonly links?: LinkCheckService,
    @Optional() private readonly achievements?: AchievementService,
    @Optional() private readonly events?: EventsService,
  ) {}

  /**
   * Copia um roadmap já decidido (recorte de trilha curada) para linhas
   * próprias do usuário. É uma CÓPIA campo a campo, deliberadamente: o
   * `payload` que chega aponta para conteúdo compartilhado por vários usuários
   * — nada dele pode ser referenciado nem mutado aqui. O progresso é sempre
   * individual; um tópico só nasce concluído quando o rascunho diz que a pessoa
   * já domina aquela habilidade.
   *
   * Os recursos (Etapa 8) seguem a mesma regra: viram linhas próprias em
   * `topic_resources`, copiadas do molde, na mesma transação.
   */
  async createFrom(
    userId: string,
    payload: RoadmapDraft,
  ): Promise<RoadmapDetailDto> {
    const roadmap = this.roadmaps.create({
      userId,
      targetArea: payload.targetArea,
      justification: payload.justification,
      status: 'active',
      trackSlug: payload.trackSlug ?? null,
      answers: payload.answers ?? null,
      modules: payload.modules.map((module) => ({
        title: module.title,
        description: module.description,
        order: module.order,
        topics: module.topics.map((topic) => ({
          title: topic.title,
          kind: topic.kind ?? 'topic',
          description: topic.description ?? null,
          order: topic.order,
          isCompleted: topic.isCompleted ?? false,
          estimatedHours: topic.estimatedHours ?? null,
          trackTopicId: topic.trackTopicId ?? null,
          resources: this.toResourceRows(topic.resources),
        })),
      })),
    });

    // cascade:['insert'] grava roadmap + módulos + tópicos + recursos numa
    // transação só.
    const saved = await this.roadmaps.save(roadmap);
    await this.events?.track('roadmap_created', {
      userId,
      roadmapId: saved.id,
      dedupeKey: saved.id,
    });

    // Relemos pelo caminho normal: a resposta do POST fica byte a byte igual à
    // do GET /roadmap/:id, sem depender de quais colunas o save() devolve.
    return this.findDetail(userId, saved.id);
  }

  /**
   * Lista os roadmaps do usuário com o progresso agregado no banco — uma query
   * só, sem N+1 e sem carregar as árvores inteiras.
   */
  async listForUser(userId: string): Promise<RoadmapListItemDto[]> {
    const rows = await this.roadmaps
      .createQueryBuilder('r')
      .leftJoin('r.modules', 'm')
      .leftJoin('m.topics', 't')
      .select('r.id', 'id')
      .addSelect('r.targetArea', 'targetArea')
      .addSelect('r.trackSlug', 'trackSlug')
      .addSelect('r.status', 'status')
      .addSelect('r.createdAt', 'createdAt')
      .addSelect('COUNT(t.id)', 'totalTopics')
      .addSelect('COUNT(t.id) FILTER (WHERE t.is_completed)', 'completedTopics')
      .where('r.userId = :userId', { userId })
      .groupBy('r.id')
      .orderBy('r.createdAt', 'DESC')
      .getRawMany<RoadmapListRow>();

    const nextByRoadmap = await this.nextTopicsOf(rows.map((row) => row.id));

    return rows.map((row) => ({
      id: row.id,
      targetArea: row.targetArea,
      trackLabel: trackLabel(row.trackSlug, row.targetArea),
      status: row.status,
      createdAt: new Date(row.createdAt).toISOString(),
      progress: this.toProgress(
        Number(row.completedTopics),
        Number(row.totalTopics),
      ),
      nextTopic: nextByRoadmap.get(row.id) ?? null,
    }));
  }

  /**
   * "Continuar de onde parou": o primeiro item pendente de cada roadmap, na
   * ordem de estudo (módulo, depois tópico). Uma consulta para a lista toda.
   */
  private async nextTopicsOf(
    roadmapIds: string[],
  ): Promise<Map<string, NextTopicDto>> {
    if (roadmapIds.length === 0) return new Map();
    const rows: NextTopicRow[] = await this.roadmaps.query(
      `SELECT DISTINCT ON (m."roadmap_id")
              m."roadmap_id" AS "roadmapId", t."id", t."title",
              m."title" AS "moduleTitle"
         FROM "roadmap_topics" t
         JOIN "roadmap_modules" m ON m."id" = t."module_id"
        WHERE m."roadmap_id" = ANY($1::uuid[]) AND NOT t."is_completed"
        ORDER BY m."roadmap_id", m."order_index", t."order_index"`,
      [roadmapIds],
    );
    return new Map(
      rows.map((row) => [
        row.roadmapId,
        { id: row.id, title: row.title, moduleTitle: row.moduleTitle },
      ]),
    );
  }

  /** Detalhe completo (módulos + tópicos), já validando ownership. */
  async findDetail(
    userId: string,
    roadmapId: string,
  ): Promise<RoadmapDetailDto> {
    const roadmap = await this.loadOwned(userId, roadmapId);
    return this.withoutBrokenLinks(this.toDetailDto(roadmap));
  }

  /**
   * Links confirmados como quebrados pela checagem automática (A.5) somem da
   * tela. A linha continua no banco, com o andamento da pessoa: se o link
   * voltar a responder, ele reaparece sozinho na próxima checagem.
   */
  private async withoutBrokenLinks(
    detail: RoadmapDetailDto,
  ): Promise<RoadmapDetailDto> {
    if (!this.links) return detail;
    const urls = detail.modules.flatMap((module) =>
      module.topics.flatMap((topic) => topic.resources.map((r) => r.url)),
    );
    const broken = await this.links.brokenUrls(urls);
    if (broken.size === 0) return detail;
    return {
      ...detail,
      modules: detail.modules.map((module) => ({
        ...module,
        topics: module.topics.map((topic) => ({
          ...topic,
          resources: topic.resources.filter((r) => !broken.has(r.url)),
        })),
      })),
    };
  }

  /**
   * FR-03.3 — alterna a conclusão de um tópico. O tópico precisa pertencer a um
   * módulo DESTE roadmap: um topicId de outro usuário sob um :id próprio dá 404.
   */
  async toggleTopic(
    userId: string,
    roadmapId: string,
    topicId: string,
  ): Promise<ToggleTopicResponseDto> {
    const roadmap = await this.loadOwned(userId, roadmapId);

    const topic = roadmap.modules
      .flatMap((module) => module.topics)
      .find((candidate) => candidate.id === topicId);

    if (!topic) {
      throw new NotFoundException('Tópico não encontrado neste roadmap.');
    }

    topic.isCompleted = !topic.isCompleted;
    topic.completedAt = topic.isCompleted ? new Date() : null;
    await this.topics.save(topic);

    // C4 — só a primeira etapa concluída da pessoa conta (chave = userId).
    if (topic.isCompleted) {
      await this.events?.track('first_topic_completed', {
        userId,
        roadmapId,
        dedupeKey: userId,
      });
    }

    // C3 — fechou uma estação ou a rota: registra a conquista (idempotente).
    const achievement =
      topic.isCompleted && this.achievements
        ? await this.achievements.recordCompletion(roadmap, topic.id)
        : null;

    // A árvore em memória já reflete o toggle — o progresso sai dela, sem
    // uma segunda ida ao banco.
    return {
      topicId: topic.id,
      isCompleted: topic.isCompleted,
      progress: this.progressOf(roadmap),
      achievement,
    };
  }

  /**
   * Sala de estudo — registra o andamento num recurso do tópico. Só avança:
   * status menor que o atual e `watchedSeconds` menor que o já visto são
   * ignorados, porque o player manda atualizações periódicas e fora de ordem
   * (duas abas, rede lenta) não podem desfazer o que a pessoa já assistiu.
   */
  async updateResourceProgress(
    userId: string,
    roadmapId: string,
    topicId: string,
    resourceId: string,
    update: UpdateResourceProgressRequestDto,
  ): Promise<ResourceProgressDto> {
    const topic = await this.loadOwnedTopic(userId, roadmapId, topicId);
    const resource = (topic.resources ?? []).find(
      (candidate) => candidate.id === resourceId,
    );
    if (!resource) {
      throw new NotFoundException('Recurso não encontrado neste tópico.');
    }

    const current = resource.status ?? 'not_started';
    const status =
      STATUS_RANK[update.status] > STATUS_RANK[current]
        ? update.status
        : current;
    const watchedSeconds = Math.max(
      resource.watchedSeconds ?? 0,
      update.watchedSeconds ?? 0,
    );

    if (status !== current || watchedSeconds !== resource.watchedSeconds) {
      await this.resources.update(
        { id: resource.id },
        { status, watchedSeconds },
      );
    }

    return { resourceId: resource.id, status, watchedSeconds };
  }

  /** Sala de estudo — anotação do tópico (vazia quando nunca foi escrita). */
  async getNote(
    userId: string,
    roadmapId: string,
    topicId: string,
  ): Promise<TopicNoteDto> {
    const topic = await this.loadOwnedTopic(userId, roadmapId, topicId);
    return this.toNoteDto(topic);
  }

  /**
   * Substitui a anotação inteira (autosave do editor). String vazia apaga o
   * texto, mas mantém `updatedAt` — "apaguei" também é uma edição.
   */
  async updateNote(
    userId: string,
    roadmapId: string,
    topicId: string,
    content: string,
  ): Promise<TopicNoteDto> {
    const topic = await this.loadOwnedTopic(userId, roadmapId, topicId);
    topic.note = content;
    topic.noteUpdatedAt = new Date();
    await this.topics.update(
      { id: topic.id },
      { note: topic.note, noteUpdatedAt: topic.noteUpdatedAt },
    );
    return this.toNoteDto(topic);
  }

  /**
   * Exclui o roadmap do usuário. Só a linha de `roadmaps` é apagada: módulos e
   * tópicos vão junto pelo ON DELETE CASCADE da migration (regra no banco, não
   * na aplicação), e `roadmap_templates` não é tocado — o cache é molde
   * compartilhado, não pertence a este usuário.
   *
   * Passa pelo mesmo `loadOwned` do resto: 404 se não existe, 403 se é de outra
   * pessoa. Excluir é irreversível, então distinguir os dois importa mais aqui
   * do que em qualquer outra rota.
   */
  async remove(userId: string, roadmapId: string): Promise<void> {
    const roadmap = await this.loadOwned(userId, roadmapId);
    await this.roadmaps.delete({ id: roadmap.id });
  }

  /**
   * FR-04.2 — aplica um reajuste já produzido pela IA. É o MESMO roadmap: o id,
   * a targetArea e a justification não são tocados; muda só a árvore de módulos
   * e tópicos.
   *
   * Tudo numa transação, e o plano de escrita é (re)construído AQUI DENTRO,
   * contra o estado recém-lido: se o usuário marcou um tópico enquanto a IA
   * pensava (a chamada leva segundos), a validação de integridade roda de novo
   * sobre a realidade atual e rejeita o ajuste em vez de gravar por cima.
   *
   * Além disso, as escritas destrutivas carregam a regra no próprio SQL
   * (`is_completed = false`, `NOT EXISTS (... concluído ...)`). Assim nem uma
   * corrida na janela entre o SELECT e o DELETE consegue remover progresso: o
   * banco simplesmente não apaga a linha. É a terceira camada, depois do prompt
   * e do validador.
   */
  async applyAdjustment(
    userId: string,
    roadmapId: string,
    ai: AdjustedRoadmapDto,
  ): Promise<AppliedAdjustment> {
    return this.roadmaps.manager.transaction(async (manager) => {
      const before = await this.loadOwned(userId, roadmapId, manager);
      const plan = buildAdjustmentPlan(this.toDetailDto(before), ai);

      if (plan.topicIdsToDelete.length > 0) {
        await manager
          .createQueryBuilder()
          .delete()
          .from(Topic)
          .where('id IN (:...ids)', { ids: plan.topicIdsToDelete })
          .andWhere('is_completed = false')
          .execute();
      }

      if (plan.moduleIdsToDelete.length > 0) {
        await manager
          .createQueryBuilder()
          .delete()
          .from(ModuleEntity)
          .where('id IN (:...ids)', { ids: plan.moduleIdsToDelete })
          .andWhere(
            `NOT EXISTS (
               SELECT 1 FROM "roadmap_topics" t
               WHERE t."module_id" = "roadmap_modules"."id" AND t."is_completed"
             )`,
          )
          .execute();
      }

      if (plan.moduleInserts.length > 0) {
        await manager.insert(
          ModuleEntity,
          plan.moduleInserts.map((module) => ({ ...module, roadmapId })),
        );
      }

      for (const module of plan.moduleUpdates) {
        await manager.update(ModuleEntity, module.id, {
          title: module.title,
          description: module.description,
          order: module.order,
        });
      }

      if (plan.topicInserts.length > 0) {
        await manager.insert(
          Topic,
          plan.topicInserts.map((topic) => ({
            id: topic.id,
            moduleId: topic.moduleId,
            title: topic.title,
            order: topic.order,
            isCompleted: false,
            estimatedHours: this.toIntHours(topic.estimatedHours),
          })),
        );
      }

      // Só tópicos PENDENTES têm conteúdo reescrito — e o `is_completed = false`
      // no WHERE garante isso mesmo se o estado mudar no meio da transação.
      for (const topic of plan.topicUpdates) {
        await manager
          .createQueryBuilder()
          .update(Topic)
          .set({
            moduleId: topic.moduleId,
            title: topic.title,
            order: topic.order,
            estimatedHours: this.toIntHours(topic.estimatedHours),
          })
          .where('id = :id', { id: topic.id })
          .andWhere('is_completed = false')
          .execute();
      }

      // Concluídos: só a posição. Nenhuma coluna de conteúdo entra neste UPDATE.
      for (const { id, order } of plan.completedTopicOrders) {
        await manager.update(Topic, id, { order });
      }

      const after = await this.loadOwned(userId, roadmapId, manager);
      return {
        response: {
          roadmap: this.toDetailDto(after),
          adjustmentSummary: ai.adjustmentSummary,
          changes: plan.changes,
        },
        // A descoberta de recursos NÃO acontece aqui: ela leva segundos por
        // tópico e manteria esta transação aberta o tempo todo. O orquestrador
        // faz isso depois do commit (Etapa 8).
        topicsNeedingResources: plan.topicsNeedingResources,
      };
    });
  }

  /**
   * Etapa 8 — troca os recursos de tópicos que mudaram de assunto no reajuste.
   *
   * Apaga os antigos de TODOS os `topicIds` informados, mesmo os que não
   * receberam substitutos: se o título mudou, os links velhos falam de outra
   * coisa e ficar sem recurso é melhor do que ficar com o recurso errado.
   *
   * Pelo mesmo motivo o vínculo com o tópico da trilha curada é cortado: sem
   * isso, a fila de recursos das trilhas poderia devolver a um tópico
   * renomeado os links do assunto antigo.
   */
  async replaceTopicResources(
    topicIds: string[],
    resourcesByTopicId: Map<string, ResourceContentDto[]>,
  ): Promise<void> {
    if (topicIds.length === 0) {
      return;
    }

    await this.roadmaps.manager.transaction(async (manager) => {
      await manager.delete(Resource, { topicId: In(topicIds) });
      await manager.update(Topic, { id: In(topicIds) }, { trackTopicId: null });

      const rows = topicIds.flatMap((topicId) =>
        this.toResourceRows(resourcesByTopicId.get(topicId)).map(
          (resource) => ({
            ...resource,
            topicId,
          }),
        ),
      );

      if (rows.length > 0) {
        await manager.insert(Resource, rows);
      }
    });
  }

  /**
   * Molde → linhas de `topic_resources`. Deduplica por URL porque a tabela tem
   * UNIQUE (topic_id, url): um template gravado por uma versão anterior poderia
   * trazer repetição e derrubar o insert inteiro.
   */
  private toResourceRows(resources: ResourceContentDto[] | undefined) {
    if (!resources || resources.length === 0) {
      return [];
    }

    const seen = new Set<string>();
    return resources.flatMap((resource, order) => {
      if (seen.has(resource.url)) {
        return [];
      }
      seen.add(resource.url);
      return [
        {
          title: resource.title,
          url: resource.url,
          type: resource.type,
          thumbnailUrl: resource.thumbnailUrl ?? null,
          source: resource.source,
          order,
        },
      ];
    });
  }

  /** `estimated_hours` é integer no banco; a IA pode mandar 4.5. */
  private toIntHours(hours: number | null): number | null {
    return hours === null ? null : Math.round(hours);
  }

  /**
   * Carrega o roadmap pelo id e só então compara o dono. Buscar por
   * `{ id, userId }` seria mais curto, mas devolveria 404 para roadmap de
   * outra pessoa — queremos distinguir "não existe" (404) de "não é seu" (403).
   *
   * `manager` presente = leitura dentro de uma transação (reajuste); ausente =
   * repositório normal. A regra de ownership é a mesma nos dois caminhos.
   */
  private async loadOwned(
    userId: string,
    roadmapId: string,
    manager?: EntityManager,
  ): Promise<Roadmap> {
    const repository = manager ? manager.getRepository(Roadmap) : this.roadmaps;
    const roadmap = await repository.findOne({
      where: { id: roadmapId },
      relations: { modules: { topics: { resources: true } } },
    });

    if (!roadmap) {
      throw new NotFoundException('Roadmap não encontrado.');
    }
    if (roadmap.userId !== userId) {
      throw new ForbiddenException('Este roadmap pertence a outro usuário.');
    }
    return roadmap;
  }

  /**
   * Checagem de dono sem carregar a árvore do roadmap: para rotas chamadas com
   * frequência (o aviso de tempo de estudo vem a cada minuto). Mesmas regras
   * do `loadOwned`: 404 se não existe, 403 se é de outra pessoa.
   */
  async assertOwner(userId: string, roadmapId: string): Promise<void> {
    const roadmap = await this.roadmaps.findOne({
      where: { id: roadmapId },
      select: { id: true, userId: true },
    });
    if (!roadmap) {
      throw new NotFoundException('Roadmap não encontrado.');
    }
    if (roadmap.userId !== userId) {
      throw new ForbiddenException('Este roadmap pertence a outro usuário.');
    }
  }

  /** Roadmap completo do usuário (módulos e tópicos), com a checagem de dono. */
  async loadOwnedRoadmap(userId: string, roadmapId: string): Promise<Roadmap> {
    return this.loadOwned(userId, roadmapId);
  }

  /**
   * Tópico de um roadmap do usuário. Mesma regra do `toggleTopic`: o tópico
   * precisa estar num módulo DESTE roadmap, senão 404 (e roadmap alheio, 403).
   * Público porque outros services da sala de estudo (quiz) dependem da mesma
   * checagem de dono.
   */
  async loadOwnedTopic(
    userId: string,
    roadmapId: string,
    topicId: string,
  ): Promise<Topic> {
    const roadmap = await this.loadOwned(userId, roadmapId);
    const topic = roadmap.modules
      .flatMap((module) => module.topics)
      .find((candidate) => candidate.id === topicId);
    if (!topic) {
      throw new NotFoundException('Tópico não encontrado neste roadmap.');
    }
    return topic;
  }

  private toNoteDto(topic: Topic): TopicNoteDto {
    return {
      topicId: topic.id,
      content: topic.note ?? '',
      updatedAt: topic.noteUpdatedAt ? topic.noteUpdatedAt.toISOString() : null,
    };
  }

  private toDetailDto(roadmap: Roadmap): RoadmapDetailDto {
    // docs/TRILHAS.md §5: quem prefere fundamentos vê os artigos primeiro.
    const articlesFirst = roadmap.answers?.learningStyle === 'teorico';
    return {
      id: roadmap.id,
      targetArea: roadmap.targetArea,
      trackLabel: trackLabel(roadmap.trackSlug, roadmap.targetArea),
      technology: findTrack(roadmap.trackSlug)?.technology ?? null,
      justification: roadmap.justification,
      status: roadmap.status,
      createdAt: roadmap.createdAt.toISOString(),
      progress: this.progressOf(roadmap),
      weeklyHours: roadmap.answers
        ? WEEKLY_HOURS[roadmap.answers.weeklyTime]
        : null,
      modules: [...roadmap.modules]
        .sort((a, b) => a.order - b.order)
        .map((module) => ({
          id: module.id,
          title: module.title,
          description: module.description,
          order: module.order,
          topics: [...module.topics]
            .sort((a, b) => a.order - b.order)
            .map((topic) => ({
              id: topic.id,
              // `?? 'topic'`: linha carregada sem a coluna (mocks, leituras parciais).
              kind: topic.kind ?? 'topic',
              title: topic.title,
              ...(topic.description ? { description: topic.description } : {}),
              order: topic.order,
              isCompleted: topic.isCompleted,
              estimatedHours: topic.estimatedHours ?? undefined,
              resources: this.toResourceDtos(topic.resources, articlesFirst),
            })),
        })),
    };
  }

  /**
   * Recursos do tópico, sempre como array (a relação pode nem ter sido
   * carregada) e em ordem estável: YouTube antes de web (ou o inverso, com
   * `articlesFirst`), depois por título.
   *
   * A ordenação não vem do banco de propósito — `created_at` é o mesmo para
   * todas as linhas gravadas na mesma transação, então não serve de critério.
   */
  private toResourceDtos(
    resources: Resource[] | undefined,
    articlesFirst = false,
  ) {
    const last = articlesFirst ? 'youtube' : 'web';
    return [...(resources ?? [])]
      .sort(
        (a, b) =>
          Number(a.source === last) - Number(b.source === last) ||
          (a.order ?? 0) - (b.order ?? 0) ||
          a.title.localeCompare(b.title),
      )
      .map((resource) => ({
        id: resource.id,
        title: resource.title,
        url: resource.url,
        type: resource.type,
        source: resource.source,
        ...(resource.thumbnailUrl
          ? { thumbnailUrl: resource.thumbnailUrl }
          : {}),
        // `??`: linha carregada sem as colunas novas (mocks, leituras parciais).
        status: resource.status ?? 'not_started',
        watchedSeconds: resource.watchedSeconds ?? 0,
      }));
  }

  private progressOf(roadmap: Roadmap): RoadmapProgressDto {
    const topics = roadmap.modules.flatMap((module) => module.topics);
    const completed = topics.filter((topic) => topic.isCompleted).length;
    return this.toProgress(completed, topics.length);
  }

  /**
   * Fórmula única do percentual — lista, detalhe e toggle não podem divergir.
   * Vem de `@estudeai/shared-types` (etapas = paradas + checkpoints), a mesma
   * que o web usa.
   */
  private toProgress(completed: number, total: number): RoadmapProgressDto {
    return stepProgress(completed, total);
  }
}

import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import hpp from 'hpp';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  if (process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  } else if (process.env.NODE_ENV === 'production') {
    // Atrás do proxy do Render, sem isto todo mundo tem o mesmo IP e o limite
    // de tentativas de login de um vira o bloqueio de todos (V6).
    new Logger('Bootstrap').warn(
      'TRUST_PROXY não está ligado em produção: o rate limit vê o IP do proxy, não o do usuário.',
    );
  }

  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.use(hpp());
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());

  // credentials:true é obrigatório para o browser enviar/receber o cookie de refresh.
  app.enableCors({
    origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000',
    credentials: true,
  });

  const port = process.env.PORT ?? 3001;
  await app.listen(port);
}
void bootstrap();

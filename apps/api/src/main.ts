import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const apiPrefix = config
    .get<string>('API_PREFIX', 'api/v1')
    .replace(/^\/+|\/+$/g, '');

  app.setGlobalPrefix(apiPrefix);

  const openApi = new DocumentBuilder()
    .setTitle('Boss Dealer Autos API')
    .setDescription('Public catalogue and staff inventory operations. Administrative routes require a valid staff session and vehicle permission.')
    .setVersion('1.0.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'session token' }, 'staff-session')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'customer session' }, 'customer-session')
    .build();
  const document = SwaggerModule.createDocument(app, openApi);
  SwaggerModule.setup('api/docs', app, document, { jsonDocumentUrl: 'api/openapi.json' });

  await app.listen(config.get<number>('PORT', 3001));
}
await bootstrap();

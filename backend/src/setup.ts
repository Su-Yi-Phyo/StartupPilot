import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableShutdownHooks();
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder().setTitle('StartupPilot API').setVersion('0.1.0').addBearerAuth().build();
    SwaggerModule.setup('swagger', app, SwaggerModule.createDocument(app, config));
  }
}

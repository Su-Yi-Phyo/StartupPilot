import { OverviewModule } from './project-overview/overview.module';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseOptions } from './database/options';
import { validateEnvironment } from './database/environment';
import { HealthController } from './health/health.controller';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { ProjectsModule } from './projects/projects.module';
import { IdeaValidationModule } from './idea-validation/idea-validation.module';
import { MvpModule } from './mvp/mvp.module';
import { RoadmapModule } from './roadmap/roadmap.module';
import { CanvasModule } from './business-model/canvas.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '../.env', validate: validateEnvironment }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => databaseOptions(config),
    }),
    UsersModule,
    AuthModule,
    ProjectsModule,
    IdeaValidationModule,
    MvpModule,
    RoadmapModule,
    CanvasModule,
    OverviewModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}

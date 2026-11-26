import { AssumptionValidation } from '../idea-validation/assumption-validation.entity';
import { SavedRoadmapPlan } from '../roadmap/roadmap-plan.entity';
import { SavedMvpPlan } from '../mvp/mvp-plan.entity';
import { CompetitorRecord } from '../competitors/competitor.entity';
import { ConfigService } from '@nestjs/config';
import { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import { User } from '../users/user.entity';
import { Project } from '../projects/project.entity';
import { ProjectValidation } from '../idea-validation/project-validation.entity';
import { MvpFeature } from '../mvp/mvp.entity';
import { Milestone } from '../roadmap/milestone.entity';
import { BusinessModelCanvas } from '../business-model/canvas.entity';
import { FinancialScenario } from '../business-model/financial.entity';

export function databaseOptions(config: ConfigService): PostgresConnectionOptions {
  return {
    type: 'postgres',
    host: config.get<string>('DB_HOST', 'localhost'),
    port: Number(config.get('DB_PORT', 5432)),
    username: config.get<string>('DB_USER') ?? config.get<string>('POSTGRES_USER', 'startuppilot'),
    password: config.get<string>('DB_PASSWORD') ?? config.get<string>('POSTGRES_PASSWORD'),
    database: config.get<string>('DB_NAME') ?? config.get<string>('POSTGRES_DB', 'startuppilot'),
    entities: [AssumptionValidation, SavedRoadmapPlan, SavedMvpPlan, CompetitorRecord, User, Project, ProjectValidation, MvpFeature, Milestone, BusinessModelCanvas, FinancialScenario],
    migrations: [__dirname + '/migrations/*{.ts,.js}'],
    synchronize: false,
    migrationsRun: false,
    connectTimeoutMS: 5000,
    extra: { max: 10, connectionTimeoutMillis: 5000, query_timeout: 5000 },
  };
}

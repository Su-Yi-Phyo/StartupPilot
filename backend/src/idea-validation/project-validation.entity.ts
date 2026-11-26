import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { CreateProjectDto } from '../projects/project.dto';
import { Project } from '../projects/project.entity';
import { Evaluation } from './evaluation.schema';

@Entity('project_validations')
@Index('IDX_validations_project_created_id', ['projectId', 'createdAt', 'id'])
@Check('CHK_validations_score', '"overall_score" BETWEEN 0 AND 100')
export class ProjectValidation {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_project_validations' })
  id!: string;
  @Column({ name: 'project_id', type: 'uuid' })
  projectId!: string;
  @ManyToOne(() => Project, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_validations_project' })
  project!: Project;
  @Column({ name: 'submitted_brief', type: 'jsonb' })
  submittedBrief!: CreateProjectDto;
  @Column({ type: 'jsonb' })
  result!: Evaluation;
  @Column({ name: 'overall_score', type: 'integer' })
  overallScore!: number;
  @Column({ type: 'varchar', length: 100 })
  model!: string;
  @Column({ name: 'prompt_version', type: 'varchar', length: 50 })
  promptVersion!: string;
  @Column({ name: 'schema_version', type: 'varchar', length: 20 })
  schemaVersion!: string;
  @Column({ name: 'processing_acknowledged_at', type: 'timestamptz' })
  processingAcknowledgedAt!: Date;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

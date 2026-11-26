import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { Project } from '../projects/project.entity';
import { CreateProjectDto } from '../projects/project.dto';
import { CompetitorAnalysis } from './competitor.schema';
@Entity('competitor_analyses')
@Check('competitor_analyses_version_check', '"version" >= 1')
@Index('IDX_competitors_project_created', ['projectId', 'createdAt', 'id'])
export class CompetitorRecord {
  @PrimaryColumn('uuid') id!: string;
  @Column({ name: 'project_id', type: 'uuid' }) projectId!: string;
  @ManyToOne(() => Project, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'competitor_analyses_project_id_fkey' }) project!: Project;
  @Column({ name: 'submitted_brief', type: 'jsonb' }) submittedBrief!: CreateProjectDto;
  @Column({ type: 'jsonb' }) result!: CompetitorAnalysis;
  @Column({ type: 'varchar', length: 100 }) model!: string;
  @Column({ name: 'prompt_version', type: 'varchar', length: 30 }) promptVersion!: string;
  @Column({ name: 'processing_acknowledged_at', type: 'timestamptz' }) processingAcknowledgedAt!: Date;
  @Column({ type: 'integer', default: 1 }) version!: number;
  @Column({ name: 'edited_at', type: 'timestamptz', nullable: true }) editedAt!: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt!: Date;
}

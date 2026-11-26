import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { Project } from '../projects/project.entity';
import { RiceDto } from './rice.dto';

@Entity('mvp_features')
@Index('IDX_mvp_project_created', ['projectId', 'createdAt', 'id'])
@Check('CHK_mvp_priority', "priority IN ('must_have', 'should_have', 'could_have')")
@Check('CHK_mvp_status', "status IN ('todo', 'in_progress', 'done')")
export class MvpFeature {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_mvp_features' }) id!: string;
  @Column({ name: 'project_id', type: 'uuid' }) projectId!: string;
  @ManyToOne(() => Project, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_mvp_project' }) project!: Project;
  @Column({ type: 'varchar', length: 150 }) title!: string;
  @Column({ type: 'jsonb', nullable: true }) rice!: RiceDto | null;
  @Column({ type: 'varchar', length: 2000, nullable: true }) description!: string | null;
  @Column({ type: 'varchar', length: 20, default: 'must_have' }) priority!: 'must_have' | 'should_have' | 'could_have';
  @Column({ type: 'varchar', length: 20, default: 'todo' }) status!: 'todo' | 'in_progress' | 'done';
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt!: Date;
}

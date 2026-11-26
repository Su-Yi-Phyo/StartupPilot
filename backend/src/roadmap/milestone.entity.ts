import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, JoinTable, ManyToMany, ManyToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { Project } from '../projects/project.entity';
import { MvpFeature } from '../mvp/mvp.entity';
@Entity('roadmap_milestones')
@Index('IDX_roadmap_project_date', ['projectId', 'targetDate', 'id'])
@Check('CHK_milestone_schedule', 'start_date IS NULL OR target_date IS NULL OR start_date <= target_date')
@Check('CHK_roadmap_status', "status IN ('todo', 'in_progress', 'done')")
export class Milestone {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_roadmap_milestones' }) id!: string;
  @Column({ name: 'project_id', type: 'uuid' }) projectId!: string;
  @ManyToOne(() => Project, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_roadmap_project' }) project!: Project;
  @Column({ type: 'varchar', length: 150 }) title!: string;
  @Column({ type: 'varchar', length: 2000, nullable: true }) description!: string | null;
  @Column({ name: 'sort_order', type: 'integer', default: 0 }) sortOrder!: number;
  @Column({ name: 'start_date', type: 'date', nullable: true }) startDate!: string | null;
  @Column({ name: 'target_date', type: 'date', nullable: true }) targetDate!: string | null;
  @Column({ type: 'varchar', length: 20, default: 'todo' }) status!: 'todo' | 'in_progress' | 'done';
  @ManyToMany(() => MvpFeature)
  @JoinTable({ name: 'roadmap_milestone_features', joinColumn: { name: 'milestone_id', referencedColumnName: 'id', foreignKeyConstraintName: 'FK_roadmap_link_milestone' }, inverseJoinColumn: { name: 'feature_id', referencedColumnName: 'id', foreignKeyConstraintName: 'FK_roadmap_link_feature' } })
  features!: MvpFeature[];
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt!: Date;
}

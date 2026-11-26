import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { Project } from '../projects/project.entity';
import { MvpPlan } from './mvp-plan.schema';
@Entity('mvp_plans')
export class SavedMvpPlan {
  @PrimaryColumn('uuid', { name: 'project_id' }) projectId!: string;
  @ManyToOne(() => Project, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_mvp_plan_project' }) project!: Project;
  @Column({ type: 'jsonb' }) plan!: MvpPlan;
  @Column({ type: 'integer' }) version!: number;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt!: Date;
}

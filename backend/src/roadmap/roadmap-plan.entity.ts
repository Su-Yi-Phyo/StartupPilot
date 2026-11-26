import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { Project } from '../projects/project.entity';
import { RoadmapPlan } from './roadmap-plan.schema';
@Entity('roadmap_plans')
export class SavedRoadmapPlan {
  @PrimaryColumn('uuid', { name: 'project_id' }) projectId!: string;
  @ManyToOne(() => Project, { nullable: false, onDelete: 'RESTRICT' }) @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_roadmap_plan_project' }) project!: Project;
  @Column({ type: 'jsonb' }) plan!: RoadmapPlan;
  @Column({ type: 'integer' }) version!: number;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt!: Date;
}

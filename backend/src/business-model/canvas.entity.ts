import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { Project } from '../projects/project.entity';
import { CanvasSections } from './canvas.dto';
@Entity('business_model_canvases')
export class BusinessModelCanvas {
  @PrimaryColumn('uuid', { name: 'project_id', primaryKeyConstraintName: 'PK_business_model_canvases' }) projectId!: string;
  @ManyToOne(() => Project, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'FK_canvas_project' }) project!: Project;
  @Column({ type: 'jsonb' }) sections!: CanvasSections;
  @Column({ type: 'integer', default: 1 }) version!: number;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt!: Date;
}

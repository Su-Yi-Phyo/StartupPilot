import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { Project } from '../projects/project.entity';
import { FinancialAssumptionsDto } from './financial.dto';

@Entity('financial_scenarios')
@Check('financial_scenarios_version_check', 'version > 0')
export class FinancialScenario {
  @PrimaryColumn('uuid', { name: 'project_id' }) projectId!: string;
  @ManyToOne(() => Project, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'financial_scenarios_project_id_fkey' }) project!: Project;
  @Column({ type: 'jsonb' }) assumptions!: FinancialAssumptionsDto;
  @Column({ type: 'integer', default: 1 }) version!: number;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt!: Date;
}

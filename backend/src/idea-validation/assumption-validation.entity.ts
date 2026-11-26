import { Project } from '../projects/project.entity';
import { ProjectValidation } from './project-validation.entity';
import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, Unique, UpdateDateColumn } from 'typeorm';
export const assumptionStatuses = ['untested', 'testing', 'supported', 'contradicted'] as const;
export type AssumptionStatus = typeof assumptionStatuses[number];
@Entity('assumption_validations')
@Index('idx_assumptions_project_created', ['projectId', 'createdAt', 'id'])
@Unique('assumption_validations_source_evaluation_id_source_assumpti_key', ['sourceEvaluationId', 'sourceAssumptionIndex'])
@Check('assumption_validations_source_assumption_index_check', 'source_assumption_index >= 0')
@Check('assumption_validations_status_check', "status IN ('untested','testing','supported','contradicted')")
@Check('assumption_validations_version_check', 'version > 0')
@Check('assumption_validations_check', 'length(testing_method) <= 2000 AND length(evidence_findings) <= 10000')
@Check('assumption_validations_check1', "status = 'untested' OR length(btrim(testing_method)) > 0")
@Check('assumption_validations_check2', "status NOT IN ('supported','contradicted') OR length(btrim(evidence_findings)) > 0")
export class AssumptionValidation {
  @PrimaryColumn('uuid') id!: string;
  @ManyToOne(() => Project, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'project_id', foreignKeyConstraintName: 'assumption_validations_project_id_fkey' }) project!: Project;
  @ManyToOne(() => ProjectValidation, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'source_evaluation_id', foreignKeyConstraintName: 'assumption_validations_source_evaluation_id_fkey' }) sourceEvaluation!: ProjectValidation;
  @Column({ name: 'project_id', type: 'uuid' }) projectId!: string;
  @Column({ name: 'source_evaluation_id', type: 'uuid' }) sourceEvaluationId!: string;
  @Column({ name: 'source_assumption_index', type: 'integer' }) sourceAssumptionIndex!: number;
  @Column({ name: 'assumption_text', type: 'text' }) assumptionText!: string;
  @Column({ name: 'testing_method', type: 'text', default: '' }) testingMethod!: string;
  @Column({ type: 'varchar', length: 20, default: 'untested' }) status!: AssumptionStatus;
  @Column({ name: 'evidence_findings', type: 'text', default: '' }) evidenceFindings!: string;
  @Column({ type: 'integer', default: 1 }) version!: number;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt!: Date;
}

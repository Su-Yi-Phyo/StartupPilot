import { Check, Column, CreateDateColumn, DeleteDateColumn, UpdateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { ProjectStatus } from './project.dto';
import { User } from '../users/user.entity';

@Entity('projects')
@Check('CHK_projects_status', "status IN ('draft', 'in_progress', 'completed')")
@Index('IDX_projects_owner_created_id', ['ownerId', 'createdAt', 'id'])
export class Project {
  @Column({ type: 'varchar', length: 20, default: 'draft' })
  status!: ProjectStatus;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_projects' })
  id!: string;

  @Column({ name: 'owner_id', type: 'uuid' })
  ownerId!: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'owner_id', foreignKeyConstraintName: 'FK_projects_owner' })
  owner!: User;

  @Column({ type: 'varchar', length: 150 })
  title!: string;

  @Column({ name: 'idea_description', type: 'varchar', length: 5000 })
  ideaDescription!: string;

  @Column({ name: 'problem_statement', type: 'varchar', length: 3000, nullable: true })
  problemStatement!: string | null;

  @Column({ name: 'target_customers', type: 'varchar', length: 2000, nullable: true })
  targetCustomers!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  industry!: string | null;

  @Column({ name: 'proposed_solution', type: 'varchar', length: 5000, nullable: true })
  proposedSolution!: string | null;

  @Column({ type: 'varchar', length: 3000, nullable: true })
  innovation!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

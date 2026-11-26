const { DataSource } = require('/app/node_modules/typeorm');
const { ConfigService } = require('/app/node_modules/@nestjs/config');
const { databaseOptions } = require('/app/dist/database/options');
const { randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');
const { AssumptionValidationService } = require('/app/dist/idea-validation/assumption-validation.service');
const { AssumptionValidation } = require('/app/dist/idea-validation/assumption-validation.entity');
const { ProjectValidation } = require('/app/dist/idea-validation/project-validation.entity');
(async () => {
 const db = await new DataSource(databaseOptions(new ConfigService(process.env))).initialize();
 const runner = db.createQueryRunner(); await runner.connect(); await runner.startTransaction();
 try {
  const owner=randomUUID(), project=randomUUID(), source=randomUUID();
  await runner.query('INSERT INTO users(id,name,email,password_hash) VALUES($1,$2,$3,$4)', [owner,'Tracker integration',owner+'@example.test','test-only']);
  await runner.query('INSERT INTO projects(id,owner_id,title,idea_description) VALUES($1,$2,$3,$4)',[project,owner,'Tracker test','Temporary transaction fixture']);
  const insertEvaluation = async id => runner.query(`INSERT INTO project_validations(id,project_id,submitted_brief,result,overall_score,model,prompt_version,schema_version,processing_acknowledged_at) VALUES($1,$2,$3,$4,50,'test','test','test',now())`,[id,project,{}, {assumptions:['Vendors have surplus']}]);
  await insertEvaluation(source);
  const projects={detail:async(user,id)=>{const rows=await runner.query('SELECT id FROM projects WHERE id=$1 AND owner_id=$2 AND deleted_at IS NULL',[id,user]); if(!rows.length) throw new Error('Not owned'); return rows[0];}};
  const service=new AssumptionValidationService(runner.manager.getRepository(AssumptionValidation),runner.manager.getRepository(ProjectValidation),projects);
  const row=await service.create(owner,project,{sourceEvaluationId:source,sourceAssumptionIndex:0});
  await service.update(owner,project,row.id,{testingMethod:'Interview vendors',status:'supported',evidenceFindings:'8 of 10 agreed',version:1});
  await insertEvaluation(randomUUID());
  const loaded=await service.list(owner,project,{page:1,pageSize:10});
  assert.equal(loaded.total,1);assert.equal(loaded.concluded,1);assert.equal(loaded.items[0].evidenceFindings,'8 of 10 agreed');assert.equal(loaded.items[0].sourceEvaluationId,source);
  await assert.rejects(service.list(randomUUID(),project,{page:1,pageSize:10}));
  await assert.rejects(service.update(owner,project,row.id,{testingMethod:'Interview',status:'testing',evidenceFindings:'',version:1}));
  await assert.rejects(service.create(owner,project,{sourceEvaluationId:source,sourceAssumptionIndex:0}));
  console.log('PASS: database persistence, counts, retained source after new evaluation, ownership, stale edits and duplicate protection. Fixtures rolled back.');
 } finally { await runner.rollbackTransaction(); await runner.release(); await db.destroy(); }
})().catch(error=>{console.error(error.message);process.exitCode=1;});

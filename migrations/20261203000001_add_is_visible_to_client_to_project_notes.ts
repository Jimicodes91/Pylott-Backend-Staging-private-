import type { Knex } from 'knex';

/**
 * Notes were readable by every client of the project, with no way to keep them internal
 * (security review I3). New flag, default OFF: a note is internal unless staff mark it for the client.
 */
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('project_notes'))) return;
  if (await knex.schema.hasColumn('project_notes', 'is_visible_to_client')) return;
  await knex.schema.alterTable('project_notes', (table) => {
    table.boolean('is_visible_to_client').notNullable().defaultTo(false);
  });
}

export async function down(knex: Knex): Promise<void> {
  if (await knex.schema.hasColumn('project_notes', 'is_visible_to_client')) {
    await knex.schema.alterTable('project_notes', (table) => table.dropColumn('is_visible_to_client'));
  }
}

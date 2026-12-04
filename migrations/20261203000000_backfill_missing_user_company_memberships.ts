import type { Knex } from 'knex';

/**
 * Every request now reads permissions from the user's ACTIVE row in user_companies (security review,
 * Dec 2026). Some users got a company only through users.company_id (e.g. the old "create company"
 * onboarding step) and never got a membership row, so they would be locked out. This adds the
 * missing rows, copying the user's role and active flag. It never changes existing rows.
 */
export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable('user_companies'))) return;

  const missing = await knex('users')
    .join('companies', 'users.company_id', 'companies.id')
    .leftJoin('user_companies', function () {
      this.on('user_companies.user_id', '=', 'users.id').andOn('user_companies.company_id', '=', 'users.company_id');
    })
    .whereNotNull('users.company_id')
    .whereNull('users.deleted_at')
    .whereNull('companies.deleted_at')
    .whereNull('user_companies.id')
    .select('users.id as user_id', 'users.company_id', 'users.role', 'users.is_active');

  const now = new Date();
  for (const row of missing) {
    await knex('user_companies').insert({
      id: knex.raw('UUID()'),
      user_id: row.user_id,
      company_id: row.company_id,
      role: row.role || 'user',
      is_active: row.is_active === 0 || row.is_active === false ? false : true,
      joined_at: now,
      created_at: now,
      updated_at: now,
    });
  }

  console.info(`Backfilled ${missing.length} missing user_companies membership(s)`);
}

export async function down(): Promise<void> {
  // Intentionally empty: the added rows can't be told apart from real memberships afterwards.
}

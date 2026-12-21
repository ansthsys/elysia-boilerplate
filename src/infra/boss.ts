import { fromBunSql, PgBoss } from 'pg-boss'
import { client } from '#infra/db/client'

export const boss = new PgBoss({ db: fromBunSql(client), schema: 'pgboss' })

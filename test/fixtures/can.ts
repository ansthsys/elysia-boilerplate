import { can } from '#infra/auth/access'

console.log(JSON.stringify({ can: can({ id: 'x', role: 'admin' }, { post: ['delete'] }) }))

import pg from 'pg';
const {Pool} = pg;
const url=process.env.DATABASE_URL;
if(!url)throw new Error('DATABASE_URL is required');
const pool=new Pool({connectionString:url,ssl:{rejectUnauthorized:false},max:1});
const client=await pool.connect();
try{
  await client.query('create table if not exists public.saha_state (id integer primary key check(id=1), body jsonb not null, updated_at timestamptz not null default now())');
  if(process.argv[2]==='load'){
    const row=(await client.query('select body from public.saha_state where id=1')).rows[0];
    process.stdout.write(JSON.stringify(row?.body??null));
  }else if(process.argv[2]==='save'){
    let input='';for await(const chunk of process.stdin)input+=chunk;
    await client.query('insert into public.saha_state(id,body) values(1,$1::jsonb) on conflict(id) do update set body=excluded.body,updated_at=now()',[input]);
  }else throw new Error('Unknown state operation');
}finally{client.release();await pool.end();}

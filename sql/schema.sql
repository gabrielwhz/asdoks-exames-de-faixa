-- =====================================================================
-- EXAME DE FAIXA — banco de dados completo
-- Use num projeto NOVO do Supabase.
-- SQL Editor > New query > cole este arquivo inteiro > Run.
-- Pode rodar de novo depois: ele só cria o que falta e atualiza as funções.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- PERFIS (nome do professor)
-- ---------------------------------------------------------------------

create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nome       text not null default '',
  email      text,
  created_at timestamptz not null default now()
);

create or replace function public.criar_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nome, email)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'nome'), ''), split_part(new.email, '@', 1)), lower(new.email))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

-- Contas criadas antes de rodar este arquivo também ganham perfil.
insert into public.profiles (id, nome, email)
select id, coalesce(nullif(trim(raw_user_meta_data->>'nome'), ''), split_part(email, '@', 1)), lower(email)
from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- TABELAS
-- ---------------------------------------------------------------------

create table if not exists public.exames (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome          text not null check (length(trim(nome)) > 0),
  data          date,
  local         text,
  -- notas que entram na média (o divisor é a quantidade marcada)
  componentes   text[] not null default array['kihon','kata','kumite','teorica']
                check (componentes <@ array['kihon','kata','kumite','teorica'] and cardinality(componentes) > 0),
  media_minima  numeric(4,2) not null default 7 check (media_minima between 0 and 10),
  created_at    timestamptz not null default now()
);

create table if not exists public.exame_membros (
  exame_id   uuid not null references public.exames(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  nome       text,
  email      text,
  papel      text not null default 'professor' check (papel in ('mestre','professor')),
  created_at timestamptz not null default now(),
  primary key (exame_id, user_id)
);

create table if not exists public.exame_convites (
  id                 uuid primary key default gen_random_uuid(),
  exame_id           uuid not null references public.exames(id) on delete cascade,
  convidado_id       uuid not null references auth.users(id) on delete cascade,
  email              text,
  convidado_nome     text,
  convidado_por_nome text,
  exame_nome         text,
  status             text not null default 'pendente' check (status in ('pendente','aceito','recusado')),
  created_at         timestamptz not null default now(),
  respondido_em      timestamptz
);
create index if not exists exame_convites_convidado_idx on public.exame_convites (convidado_id, status);
create index if not exists exame_convites_exame_idx on public.exame_convites (exame_id);

create table if not exists public.baterias (
  id          uuid primary key default gen_random_uuid(),
  exame_id    uuid not null references public.exames(id) on delete cascade,
  nome        text not null,
  ordem       int not null default 1,
  status      text not null default 'preparando'
              check (status in ('preparando','em_andamento','pausada','finalizada')),
  -- fase atual do rodízio: kihon (rodada 1), kata (rodada 2), kumite (rodada 3)
  fase        text not null default 'kihon' check (fase in ('kihon','kata','kumite')),
  iniciada_em    timestamptz,
  finalizada_em  timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists baterias_exame_idx on public.baterias (exame_id, ordem);

create table if not exists public.mesas (
  id             uuid primary key default gen_random_uuid(),
  bateria_id     uuid not null references public.baterias(id) on delete cascade,
  exame_id       uuid not null references public.exames(id) on delete cascade,
  numero         int not null default 1,
  examinador_id  uuid references auth.users(id) on delete set null,
  created_at     timestamptz not null default now()
);
create index if not exists mesas_bateria_idx on public.mesas (bateria_id, numero);
create index if not exists mesas_exame_idx on public.mesas (exame_id);

create table if not exists public.atletas (
  id             uuid primary key default gen_random_uuid(),
  exame_id       uuid not null references public.exames(id) on delete cascade,
  nome           text not null check (length(trim(nome)) > 0),
  idade          int check (idade between 0 and 120),
  graduacao      text,
  nota_teorica   numeric(4,2) check (nota_teorica between 0 and 10),
  professor_nome text,
  created_by     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  bateria_id     uuid references public.baterias(id) on delete set null,
  -- mesa_id = mesa onde o GRUPO do atleta começa (Kihon). Nas fases seguintes o grupo gira.
  mesa_id        uuid references public.mesas(id) on delete set null,
  ordem          int not null default 0,
  faltou         boolean not null default false,
  created_at     timestamptz not null default now()
);
create index if not exists atletas_exame_idx on public.atletas (exame_id);
create index if not exists atletas_bateria_idx on public.atletas (bateria_id);

create table if not exists public.notas (
  atleta_id   uuid primary key references public.atletas(id) on delete cascade,
  exame_id    uuid not null references public.exames(id) on delete cascade,
  kihon       numeric(4,2) check (kihon between 0 and 10),
  kata        numeric(4,2) check (kata between 0 and 10),
  kumite      numeric(4,2) check (kumite between 0 and 10),
  kihon_por   uuid references auth.users(id) on delete set null,
  kata_por    uuid references auth.users(id) on delete set null,
  kumite_por  uuid references auth.users(id) on delete set null,
  updated_by  uuid references auth.users(id) on delete set null,
  updated_at  timestamptz not null default now()
);
create index if not exists notas_exame_idx on public.notas (exame_id);

-- Atualização de quem já rodou uma versão anterior deste arquivo
alter table public.baterias add column if not exists fase text not null default 'kihon';
alter table public.baterias drop column if exists liberadas;
alter table public.notas add column if not exists kihon_por uuid references auth.users(id) on delete set null;
alter table public.notas add column if not exists kata_por uuid references auth.users(id) on delete set null;
alter table public.notas add column if not exists kumite_por uuid references auth.users(id) on delete set null;

create table if not exists public.resultados (
  atleta_id     uuid primary key references public.atletas(id) on delete cascade,
  exame_id      uuid not null references public.exames(id) on delete cascade,
  bateria_id    uuid references public.baterias(id) on delete cascade,
  kihon         numeric(4,2),
  kata          numeric(4,2),
  kumite        numeric(4,2),
  teorica       numeric(4,2),
  componentes   text[] not null,
  media_minima  numeric(4,2) not null,
  media         numeric(4,2),
  situacao      text not null check (situacao in ('aprovado','reprovado','faltou','incompleto')),
  calculado_em  timestamptz not null default now()
);
create index if not exists resultados_exame_idx on public.resultados (exame_id);

-- ---------------------------------------------------------------------
-- FUNÇÕES DE PERMISSÃO
-- ---------------------------------------------------------------------

create or replace function public.e_mestre(p_exame uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.exames where id = p_exame and owner_id = auth.uid());
$$;

create or replace function public.e_membro(p_exame uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.exames where id = p_exame and owner_id = auth.uid())
      or exists (select 1 from public.exame_membros where exame_id = p_exame and user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- CÁLCULO DO RESULTADO
-- O resultado só existe quando a bateria do atleta está FINALIZADA.
-- É recalculado sozinho se uma nota, a teórica, a falta ou as regras mudarem.
-- ---------------------------------------------------------------------

create or replace function public.recalcular_resultado(p_atleta uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  a public.atletas; b public.baterias; e public.exames; n public.notas;
  v_soma numeric := 0; v_qtd int := 0; v_falta boolean := false;
  v_val numeric; v_comp text; v_media numeric; v_sit text;
begin
  select * into a from public.atletas where id = p_atleta;
  if not found then return; end if;

  if a.bateria_id is not null then
    select * into b from public.baterias where id = a.bateria_id;
  end if;

  if a.bateria_id is null or b.status is distinct from 'finalizada' then
    delete from public.resultados where atleta_id = p_atleta;
    return;
  end if;

  select * into e from public.exames where id = a.exame_id;
  select * into n from public.notas where atleta_id = p_atleta;

  foreach v_comp in array e.componentes loop
    v_val := case v_comp
      when 'kihon' then n.kihon
      when 'kata' then n.kata
      when 'kumite' then n.kumite
      when 'teorica' then a.nota_teorica
    end;
    if v_val is null then
      v_falta := true;
    else
      v_soma := v_soma + v_val;
      v_qtd := v_qtd + 1;
    end if;
  end loop;

  if a.faltou then
    v_sit := 'faltou'; v_media := null;
  elsif v_falta or v_qtd = 0 then
    v_sit := 'incompleto'; v_media := null;
  else
    v_media := round(v_soma / v_qtd, 2);
    v_sit := case when v_media >= e.media_minima then 'aprovado' else 'reprovado' end;
  end if;

  insert into public.resultados (atleta_id, exame_id, bateria_id, kihon, kata, kumite, teorica,
                                 componentes, media_minima, media, situacao, calculado_em)
  values (a.id, a.exame_id, a.bateria_id, n.kihon, n.kata, n.kumite, a.nota_teorica,
          e.componentes, e.media_minima, v_media, v_sit, now())
  on conflict (atleta_id) do update set
    exame_id = excluded.exame_id, bateria_id = excluded.bateria_id,
    kihon = excluded.kihon, kata = excluded.kata, kumite = excluded.kumite, teorica = excluded.teorica,
    componentes = excluded.componentes, media_minima = excluded.media_minima,
    media = excluded.media, situacao = excluded.situacao, calculado_em = now();
end $$;

-- ---------------------------------------------------------------------
-- GATILHOS
-- ---------------------------------------------------------------------

-- Ao criar o exame, o criador entra na equipe como mestre.
create or replace function public.trg_exame_criado()
returns trigger language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = new.owner_id;
  insert into public.exame_membros (exame_id, user_id, nome, email, papel)
  values (new.id, new.owner_id, p.nome, p.email, 'mestre')
  on conflict (exame_id, user_id) do update set papel = 'mestre';
  return new;
end $$;

drop trigger if exists exame_criado on public.exames;
create trigger exame_criado after insert on public.exames
  for each row execute function public.trg_exame_criado();

-- Regras da média mudaram: recalcula as baterias já finalizadas.
create or replace function public.trg_exame_regras()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if new.componentes is distinct from old.componentes or new.media_minima is distinct from old.media_minima then
    for r in select a.id from public.atletas a join public.baterias b on b.id = a.bateria_id
             where a.exame_id = new.id and b.status = 'finalizada' loop
      perform public.recalcular_resultado(r.id);
    end loop;
  end if;
  return new;
end $$;

drop trigger if exists exame_regras on public.exames;
create trigger exame_regras after update on public.exames
  for each row execute function public.trg_exame_regras();

-- Protege as colunas de controle dos atletas: só o mestre mexe em bateria, mesa, ordem e falta.
create or replace function public.trg_atleta_antes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if not public.e_mestre(new.exame_id) then
      new.bateria_id := null; new.mesa_id := null; new.ordem := 0; new.faltou := false;
    end if;
  else
    if new.exame_id is distinct from old.exame_id or new.created_by is distinct from old.created_by then
      raise exception 'Não é permitido mudar o exame ou o autor do atleta.';
    end if;
    if not public.e_mestre(new.exame_id) and (
         new.bateria_id is distinct from old.bateria_id or new.mesa_id is distinct from old.mesa_id
      or new.ordem is distinct from old.ordem or new.faltou is distinct from old.faltou) then
      raise exception 'Só o professor mestre pode mudar mesa, bateria ou falta.';
    end if;
  end if;

  -- a bateria sempre acompanha a mesa
  if new.mesa_id is not null then
    select bateria_id into new.bateria_id from public.mesas where id = new.mesa_id;
  end if;
  return new;
end $$;

drop trigger if exists atleta_antes on public.atletas;
create trigger atleta_antes before insert or update on public.atletas
  for each row execute function public.trg_atleta_antes();

create or replace function public.trg_atleta_depois()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.nota_teorica is distinct from old.nota_teorica or new.faltou is distinct from old.faltou
     or new.bateria_id is distinct from old.bateria_id then
    perform public.recalcular_resultado(new.id);
  end if;
  return new;
end $$;

drop trigger if exists atleta_depois on public.atletas;
create trigger atleta_depois after update on public.atletas
  for each row execute function public.trg_atleta_depois();

create or replace function public.trg_nota_depois()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.recalcular_resultado(new.atleta_id);
  return new;
end $$;

drop trigger if exists nota_depois on public.notas;
create trigger nota_depois after insert or update on public.notas
  for each row execute function public.trg_nota_depois();

-- Mudou o status da bateria: guarda horários e (re)calcula os resultados.
create or replace function public.trg_bateria_antes()
returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'em_andamento' and old.status = 'preparando' then new.iniciada_em := now(); end if;
    if new.status = 'finalizada' then new.finalizada_em := now(); end if;
    if old.status = 'finalizada' then new.finalizada_em := null; end if;
  end if;
  return new;
end $$;

drop trigger if exists bateria_antes on public.baterias;
create trigger bateria_antes before update on public.baterias
  for each row execute function public.trg_bateria_antes();

create or replace function public.trg_bateria_depois()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if new.status is distinct from old.status and (new.status = 'finalizada' or old.status = 'finalizada') then
    for r in select id from public.atletas where bateria_id = new.id loop
      perform public.recalcular_resultado(r.id);
    end loop;
  end if;
  return new;
end $$;

drop trigger if exists bateria_depois on public.baterias;
create trigger bateria_depois after update on public.baterias
  for each row execute function public.trg_bateria_depois();

-- Nome do perfil mudou: atualiza o nome na equipe dos exames.
create or replace function public.trg_perfil_nome()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.nome is distinct from old.nome then
    update public.exame_membros set nome = new.nome where user_id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists perfil_nome on public.profiles;
create trigger perfil_nome after update on public.profiles
  for each row execute function public.trg_perfil_nome();

-- ---------------------------------------------------------------------
-- ACESSO PELO SITE
-- Desde 2026 o Supabase não libera tabelas novas automaticamente para o site.
-- Só usuários logados (authenticated) acessam; as regras de RLS abaixo decidem
-- quais linhas cada professor vê e pode mudar.
-- ---------------------------------------------------------------------

grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles, public.exames, public.exame_membros, public.exame_convites,
  public.baterias, public.mesas, public.atletas, public.notas, public.resultados
  to authenticated;
revoke all on
  public.profiles, public.exames, public.exame_membros, public.exame_convites,
  public.baterias, public.mesas, public.atletas, public.notas, public.resultados
  from anon;

-- ---------------------------------------------------------------------
-- RLS (quem pode ver e mudar o quê)
-- ---------------------------------------------------------------------

alter table public.profiles       enable row level security;
alter table public.exames         enable row level security;
alter table public.exame_membros  enable row level security;
alter table public.exame_convites enable row level security;
alter table public.baterias       enable row level security;
alter table public.mesas          enable row level security;
alter table public.atletas        enable row level security;
alter table public.notas          enable row level security;
alter table public.resultados     enable row level security;

drop policy if exists perfis_sel on public.profiles;
drop policy if exists perfis_upd on public.profiles;
create policy perfis_sel on public.profiles for select using (id = auth.uid());
create policy perfis_upd on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists exames_sel on public.exames;
drop policy if exists exames_ins on public.exames;
drop policy if exists exames_upd on public.exames;
drop policy if exists exames_del on public.exames;
create policy exames_sel on public.exames for select using (owner_id = auth.uid() or public.e_membro(id));
create policy exames_ins on public.exames for insert with check (owner_id = auth.uid());
create policy exames_upd on public.exames for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy exames_del on public.exames for delete using (owner_id = auth.uid());

drop policy if exists membros_sel on public.exame_membros;
drop policy if exists membros_del on public.exame_membros;
create policy membros_sel on public.exame_membros for select using (public.e_membro(exame_id));
create policy membros_del on public.exame_membros for delete
  using (papel <> 'mestre' and (public.e_mestre(exame_id) or user_id = auth.uid()));

drop policy if exists convites_sel on public.exame_convites;
drop policy if exists convites_del on public.exame_convites;
create policy convites_sel on public.exame_convites for select using (public.e_mestre(exame_id) or convidado_id = auth.uid());
create policy convites_del on public.exame_convites for delete using (public.e_mestre(exame_id));

drop policy if exists baterias_sel on public.baterias;
drop policy if exists baterias_all on public.baterias;
create policy baterias_sel on public.baterias for select using (public.e_membro(exame_id));
create policy baterias_all on public.baterias for all using (public.e_mestre(exame_id)) with check (public.e_mestre(exame_id));

drop policy if exists mesas_sel on public.mesas;
drop policy if exists mesas_all on public.mesas;
create policy mesas_sel on public.mesas for select using (public.e_membro(exame_id));
create policy mesas_all on public.mesas for all using (public.e_mestre(exame_id)) with check (public.e_mestre(exame_id));

-- Todos da equipe veem todos os atletas; cada professor edita os seus, o mestre edita todos.
drop policy if exists atletas_sel on public.atletas;
drop policy if exists atletas_ins on public.atletas;
drop policy if exists atletas_upd on public.atletas;
drop policy if exists atletas_del on public.atletas;
create policy atletas_sel on public.atletas for select using (public.e_membro(exame_id));
create policy atletas_ins on public.atletas for insert with check (created_by = auth.uid() and public.e_membro(exame_id));
create policy atletas_upd on public.atletas for update
  using (public.e_mestre(exame_id) or created_by = auth.uid())
  with check (public.e_membro(exame_id));
create policy atletas_del on public.atletas for delete using (public.e_mestre(exame_id) or created_by = auth.uid());

-- Notas e resultados: todos da equipe veem. Gravar só pelas funções abaixo.
drop policy if exists notas_sel on public.notas;
create policy notas_sel on public.notas for select using (public.e_membro(exame_id));

drop policy if exists resultados_sel on public.resultados;
create policy resultados_sel on public.resultados for select using (public.e_membro(exame_id));

-- ---------------------------------------------------------------------
-- FUNÇÕES CHAMADAS PELO SITE
-- ---------------------------------------------------------------------

-- Mesa em que o atleta está AGORA: o grupo começa na própria mesa (Kihon)
-- e anda uma mesa a cada giro (Katá = +1, Kumitê = +2), voltando ao início no fim da fila.
create or replace function public.mesa_atual(p_atleta uuid)
returns uuid language plpgsql stable security definer set search_path = public as $$
declare a public.atletas; b public.baterias; v_mesas uuid[]; v_pos int; v_rot int; v_n int;
begin
  select * into a from public.atletas where id = p_atleta;
  if not found or a.mesa_id is null then return null; end if;
  select * into b from public.baterias where id = a.bateria_id;
  select array_agg(id order by numero, created_at) into v_mesas from public.mesas where bateria_id = a.bateria_id;
  v_n := coalesce(array_length(v_mesas, 1), 0);
  v_pos := array_position(v_mesas, a.mesa_id);
  if v_n = 0 or v_pos is null then return null; end if;
  v_rot := array_position(array['kihon','kata','kumite'], b.fase) - 1;
  return v_mesas[((v_pos - 1 + v_rot) % v_n) + 1];
end $$;

-- Lança (ou apaga, com valor nulo) uma nota de kihon, kata ou kumite.
-- Examinador: só a nota da fase atual e só dos atletas que estão na mesa dele agora.
-- Mestre: qualquer nota, a qualquer momento.
create or replace function public.lancar_nota(p_atleta uuid, p_campo text, p_valor numeric)
returns void language plpgsql security definer set search_path = public as $$
declare
  a public.atletas; b public.baterias; m public.mesas; v_mestre boolean;
  v_nome text := case p_campo when 'kihon' then 'Kihon' when 'kata' then 'Katá' else 'Kumitê' end;
begin
  if p_campo not in ('kihon','kata','kumite') then
    raise exception 'Nota inválida.';
  end if;
  if p_valor is not null and (p_valor < 0 or p_valor > 10) then
    raise exception 'A nota precisa ser de 0 a 10.';
  end if;

  select * into a from public.atletas where id = p_atleta;
  if not found or not public.e_membro(a.exame_id) then
    raise exception 'Atleta não encontrado.';
  end if;

  v_mestre := public.e_mestre(a.exame_id);

  if not v_mestre then
    if a.mesa_id is null or a.bateria_id is null then
      raise exception 'Este atleta não está em nenhuma mesa.';
    end if;
    select * into b from public.baterias where id = a.bateria_id;
    if b.status = 'pausada' then
      raise exception 'A bateria está pausada.';
    end if;
    if b.status <> 'em_andamento' then
      raise exception 'A bateria não está em andamento.';
    end if;
    if b.fase <> p_campo then
      raise exception 'Agora a bateria está na fase de %. A nota de % não pode ser lançada.',
        case b.fase when 'kihon' then 'Kihon' when 'kata' then 'Katá' else 'Kumitê' end, v_nome;
    end if;
    select * into m from public.mesas where id = public.mesa_atual(a.id);
    if m.examinador_id is distinct from auth.uid() then
      raise exception 'Este atleta não está na sua mesa nesta fase.';
    end if;
    if a.faltou then
      raise exception 'O atleta está marcado como falta.';
    end if;
  end if;

  insert into public.notas (atleta_id, exame_id, updated_by)
  values (a.id, a.exame_id, auth.uid())
  on conflict (atleta_id) do nothing;

  update public.notas set
    kihon  = case when p_campo = 'kihon'  then p_valor else kihon end,
    kata   = case when p_campo = 'kata'   then p_valor else kata end,
    kumite = case when p_campo = 'kumite' then p_valor else kumite end,
    kihon_por  = case when p_campo = 'kihon'  then auth.uid() else kihon_por end,
    kata_por   = case when p_campo = 'kata'   then auth.uid() else kata_por end,
    kumite_por = case when p_campo = 'kumite' then auth.uid() else kumite_por end,
    updated_by = auth.uid(), updated_at = now()
  where atleta_id = a.id;
end $$;

-- Cria várias baterias de uma vez a partir do plano montado no site.
-- p_plano: [{"nome": "...", "mesas": [{"examinador_id": "uuid", "atletas": ["uuid", ...]}]}]
create or replace function public.criar_baterias(p_exame uuid, p_plano jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_ordem int; v_bat jsonb; v_mesa jsonb; v_bid uuid; v_mid uuid; v_num int; v_pos int;
  v_atl text; v_qtd int := 0;
begin
  if not public.e_mestre(p_exame) then
    raise exception 'Só o professor mestre pode criar baterias.';
  end if;

  select coalesce(max(ordem), 0) into v_ordem from public.baterias where exame_id = p_exame;

  for v_bat in select * from jsonb_array_elements(p_plano) loop
    v_ordem := v_ordem + 1;
    insert into public.baterias (exame_id, nome, ordem)
    values (p_exame, coalesce(nullif(trim(v_bat->>'nome'), ''), 'Bateria ' || v_ordem), v_ordem)
    returning id into v_bid;
    v_qtd := v_qtd + 1;
    v_num := 0;

    for v_mesa in select * from jsonb_array_elements(coalesce(v_bat->'mesas', '[]'::jsonb)) loop
      v_num := v_num + 1;
      insert into public.mesas (bateria_id, exame_id, numero, examinador_id)
      values (v_bid, p_exame, v_num, nullif(v_mesa->>'examinador_id', '')::uuid)
      returning id into v_mid;

      v_pos := 0;
      for v_atl in select * from jsonb_array_elements_text(coalesce(v_mesa->'atletas', '[]'::jsonb)) loop
        v_pos := v_pos + 1;
        update public.atletas set mesa_id = v_mid, bateria_id = v_bid, ordem = v_pos
        where id = v_atl::uuid and exame_id = p_exame;
      end loop;
    end loop;
  end loop;

  return v_qtd;
end $$;

create or replace function public.convidar_professor(p_exame uuid, p_email text)
returns text language plpgsql security definer set search_path = public as $$
declare v_uid uuid; v_nome text; v_email text; v_exame text; v_meu text;
begin
  if not public.e_mestre(p_exame) then
    raise exception 'Só o professor mestre pode convidar.';
  end if;

  select nome into v_exame from public.exames where id = p_exame;
  select id, nome, email into v_uid, v_nome, v_email from public.profiles
   where lower(email) = lower(trim(p_email)) limit 1;

  if v_uid is null then
    raise exception 'Não existe conta com esse e-mail. Peça para o professor criar a conta primeiro.';
  end if;
  if v_uid = auth.uid() then
    raise exception 'Você já é o professor mestre deste exame.';
  end if;
  if exists (select 1 from public.exame_membros where exame_id = p_exame and user_id = v_uid) then
    raise exception 'Esse professor já faz parte do exame.';
  end if;
  if exists (select 1 from public.exame_convites where exame_id = p_exame and convidado_id = v_uid and status = 'pendente') then
    raise exception 'Já existe um convite pendente para esse professor.';
  end if;

  delete from public.exame_convites where exame_id = p_exame and convidado_id = v_uid and status <> 'pendente';
  select nome into v_meu from public.profiles where id = auth.uid();

  insert into public.exame_convites (exame_id, convidado_id, email, convidado_nome, convidado_por_nome, exame_nome)
  values (p_exame, v_uid, v_email, v_nome, v_meu, v_exame);

  return coalesce(nullif(v_nome, ''), v_email);
end $$;

create or replace function public.responder_convite(p_convite uuid, p_aceitar boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare c public.exame_convites; p public.profiles;
begin
  select * into c from public.exame_convites
   where id = p_convite and convidado_id = auth.uid() and status = 'pendente' for update;
  if not found then
    raise exception 'Convite não encontrado ou já respondido.';
  end if;

  update public.exame_convites
     set status = case when p_aceitar then 'aceito' else 'recusado' end, respondido_em = now()
   where id = c.id;

  if p_aceitar then
    select * into p from public.profiles where id = auth.uid();
    insert into public.exame_membros (exame_id, user_id, nome, email, papel)
    values (c.exame_id, auth.uid(), p.nome, p.email, 'professor')
    on conflict do nothing;
  end if;

  return c.exame_id;
end $$;

revoke all on function public.lancar_nota(uuid, text, numeric) from public, anon;
revoke all on function public.criar_baterias(uuid, jsonb) from public, anon;
revoke all on function public.convidar_professor(uuid, text) from public, anon;
revoke all on function public.responder_convite(uuid, boolean) from public, anon;
revoke all on function public.recalcular_resultado(uuid) from public, anon, authenticated;
revoke all on function public.mesa_atual(uuid) from public, anon;
grant execute on function public.mesa_atual(uuid) to authenticated;
grant execute on function public.e_mestre(uuid) to authenticated;
grant execute on function public.e_membro(uuid) to authenticated;
grant execute on function public.lancar_nota(uuid, text, numeric) to authenticated;
grant execute on function public.criar_baterias(uuid, jsonb) to authenticated;
grant execute on function public.convidar_professor(uuid, text) to authenticated;
grant execute on function public.responder_convite(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- TEMPO REAL
-- ---------------------------------------------------------------------

do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['exames','exame_membros','baterias','mesas','atletas','notas','resultados'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

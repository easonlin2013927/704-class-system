export const uploadLimitsSchema=`
 create or replace function school_limit_upload() returns trigger language plpgsql as $$
 declare owner uuid; used_bytes bigint; owner_bytes bigint; recent_count bigint;
 begin
  perform pg_advisory_xact_lock(hashtext('704-upload-reservations'));
  if tg_table_name='school_profile_files' then owner=new.account_id; else owner=new.owner_id; end if;
  select coalesce(sum(size),0),coalesce(sum(size) filter(where account_id=owner),0),
    count(*) filter(where account_id=owner and created_at>now()-interval '15 minutes')
  into used_bytes,owner_bytes,recent_count from (
    select owner_id account_id,coalesce(declared_size,octet_length(bytes),0) size,created_at from school_attachments
    union all select owner_id,coalesce(declared_size,octet_length(bytes),0),created_at from school_message_attachments
    union all select account_id,declared_size,created_at from school_profile_files
  ) uploads;
  if used_bytes+new.declared_size>107374182400 or owner_bytes+new.declared_size>2147483648 then
    raise exception '上傳儲存配額已滿，請聯絡管理員' using errcode='P0001';
  end if;
  if recent_count>=20 then
    raise exception '上傳次數過多，請十五分鐘後再試' using errcode='P0001';
  end if;
  return new;
 end $$;
 drop trigger if exists school_upload_limit on school_attachments;
 create trigger school_upload_limit before insert on school_attachments for each row execute function school_limit_upload();
 drop trigger if exists school_upload_limit on school_message_attachments;
 create trigger school_upload_limit before insert on school_message_attachments for each row execute function school_limit_upload();
 drop trigger if exists school_upload_limit on school_profile_files;
 create trigger school_upload_limit before insert on school_profile_files for each row execute function school_limit_upload();
`;

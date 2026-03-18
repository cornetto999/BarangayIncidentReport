-- Seed demo dashboard users for quick testing
-- Staff: staff@barangay.gov.ph / staff123
-- Admin: admin@barangay.gov.ph / admin123

DO $$
DECLARE
  v_staff_email CONSTANT text := 'staff@barangay.gov.ph';
  v_admin_email CONSTANT text := 'admin@barangay.gov.ph';
  v_staff_id uuid;
  v_admin_id uuid;
  v_default_barangay uuid;
BEGIN
  SELECT id INTO v_default_barangay
  FROM public.barangays
  ORDER BY created_at NULLS LAST, name
  LIMIT 1;

  SELECT id INTO v_staff_id FROM auth.users WHERE email = v_staff_email;
  IF v_staff_id IS NULL THEN
    v_staff_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) VALUES (
      v_staff_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      v_staff_email,
      crypt('staff123', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}',
      '{}',
      now(),
      now(),
      '',
      '',
      '',
      ''
    );
  ELSE
    UPDATE auth.users
    SET encrypted_password = crypt('staff123', gen_salt('bf')),
        email_confirmed_at = COALESCE(email_confirmed_at, now()),
        updated_at = now()
    WHERE id = v_staff_id;
  END IF;

  INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    created_at,
    updated_at,
    last_sign_in_at
  )
  SELECT gen_random_uuid(), v_staff_id,
         jsonb_build_object('sub', v_staff_id::text, 'email', v_staff_email),
         'email', v_staff_email, now(), now(), now()
  WHERE NOT EXISTS (
    SELECT 1 FROM auth.identities WHERE provider = 'email' AND provider_id = v_staff_email
  );

  SELECT id INTO v_admin_id FROM auth.users WHERE email = v_admin_email;
  IF v_admin_id IS NULL THEN
    v_admin_id := gen_random_uuid();
    INSERT INTO auth.users (
      id,
      instance_id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) VALUES (
      v_admin_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      v_admin_email,
      crypt('admin123', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}',
      '{}',
      now(),
      now(),
      '',
      '',
      '',
      ''
    );
  ELSE
    UPDATE auth.users
    SET encrypted_password = crypt('admin123', gen_salt('bf')),
        email_confirmed_at = COALESCE(email_confirmed_at, now()),
        updated_at = now()
    WHERE id = v_admin_id;
  END IF;

  INSERT INTO auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    created_at,
    updated_at,
    last_sign_in_at
  )
  SELECT gen_random_uuid(), v_admin_id,
         jsonb_build_object('sub', v_admin_id::text, 'email', v_admin_email),
         'email', v_admin_email, now(), now(), now()
  WHERE NOT EXISTS (
    SELECT 1 FROM auth.identities WHERE provider = 'email' AND provider_id = v_admin_email
  );

  INSERT INTO public.staff_profiles (id, barangay_id, full_name, phone)
  VALUES (v_staff_id, v_default_barangay, 'Demo Staff', NULL)
  ON CONFLICT (id) DO UPDATE
    SET barangay_id = EXCLUDED.barangay_id,
        full_name = EXCLUDED.full_name;

  INSERT INTO public.staff_profiles (id, barangay_id, full_name, phone)
  VALUES (v_admin_id, v_default_barangay, 'Demo Admin', NULL)
  ON CONFLICT (id) DO UPDATE
    SET barangay_id = EXCLUDED.barangay_id,
        full_name = EXCLUDED.full_name;

  INSERT INTO public.staff_roles (user_id, role)
  VALUES (v_staff_id, 'staff')
  ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;

  INSERT INTO public.staff_roles (user_id, role)
  VALUES (v_admin_id, 'admin')
  ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;
END $$;

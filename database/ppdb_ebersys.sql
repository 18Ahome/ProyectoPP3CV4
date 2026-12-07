--
-- PostgreSQL database dump
--

-- Dumped from database version 16.4
-- Dumped by pg_dump version 16.4

-- Started on 2026-12-07 07:38:06

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 2 (class 3079 OID 16602)
-- Name: uuid-ossp; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;


--
-- TOC entry 4913 (class 0 OID 0)
-- Dependencies: 2
-- Name: EXTENSION "uuid-ossp"; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION "uuid-ossp" IS 'generate universally unique identifiers (UUIDs)';


--
-- TOC entry 863 (class 1247 OID 16624)
-- Name: estado_cita; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_cita AS ENUM (
    'programada',
    'en_curso',
    'finalizada',
    'cancelada',
    'cancelada_medico',
    'inasistencia'
);


--
-- TOC entry 866 (class 1247 OID 16634)
-- Name: estado_receta; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_receta AS ENUM (
    'pendiente',
    'surtida'
);


--
-- TOC entry 860 (class 1247 OID 16614)
-- Name: sistema_rol; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.sistema_rol AS ENUM (
    'paciente',
    'doctor',
    'empleado_farmacia',
    'admin'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 224 (class 1259 OID 16840)
-- Name: bloqueos_agenda; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bloqueos_agenda (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    doctor_id uuid NOT NULL,
    fecha_inicio timestamp without time zone NOT NULL,
    fecha_fin timestamp without time zone NOT NULL,
    estado character varying(20) DEFAULT 'BLOQUEADO'::character varying NOT NULL,
    motivo text,
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- TOC entry 221 (class 1259 OID 16702)
-- Name: citas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.citas (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    paciente_id uuid NOT NULL,
    doctor_id uuid NOT NULL,
    consultorio_id uuid NOT NULL,
    fecha_hora timestamp without time zone NOT NULL,
    estado public.estado_cita DEFAULT 'programada'::public.estado_cita NOT NULL,
    diagnostico text,
    observaciones text,
    fecha_actualizacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    motivo_cancelacion text,
    tipo_cancelacion character varying(50),
    doctor_sustituto_propuesto_id uuid,
    estado_reubicacion character varying(50)
);


--
-- TOC entry 219 (class 1259 OID 16676)
-- Name: consultorios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.consultorios (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    numero character varying(10) NOT NULL,
    ubicacion_piso character varying(50) NOT NULL,
    doctor_asignado_id uuid,
    especialidad character varying(100) DEFAULT 'Medicina General'::character varying NOT NULL
);


--
-- TOC entry 222 (class 1259 OID 16805)
-- Name: consultorios_doctores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.consultorios_doctores (
    consultorio_id uuid NOT NULL,
    doctor_id uuid NOT NULL
);


--
-- TOC entry 223 (class 1259 OID 16820)
-- Name: especialidades; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.especialidades (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    nombre character varying(100) NOT NULL
);


--
-- TOC entry 220 (class 1259 OID 16689)
-- Name: horarios_consultorios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.horarios_consultorios (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    consultorio_id uuid NOT NULL,
    dia_semana integer NOT NULL,
    hora_inicio time without time zone NOT NULL,
    hora_fin time without time zone NOT NULL,
    CONSTRAINT chk_horas CHECK ((hora_inicio < hora_fin)),
    CONSTRAINT horarios_consultorios_dia_semana_check CHECK (((dia_semana >= 1) AND (dia_semana <= 7)))
);


--
-- TOC entry 225 (class 1259 OID 16855)
-- Name: notificaciones_pacientes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notificaciones_pacientes (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    paciente_id uuid NOT NULL,
    cita_id uuid NOT NULL,
    mensaje text NOT NULL,
    leida boolean DEFAULT false NOT NULL,
    requiere_confirmacion boolean DEFAULT false NOT NULL,
    doctor_sustituto_id uuid,
    fecha_creacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- TOC entry 218 (class 1259 OID 16664)
-- Name: pacientes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pacientes (
    usuario_id uuid NOT NULL,
    num_seguridad_social character varying(20) NOT NULL,
    fecha_nacimiento date NOT NULL,
    telefono character varying(20)
);


--
-- TOC entry 217 (class 1259 OID 16650)
-- Name: personal_salud; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.personal_salud (
    usuario_id uuid NOT NULL,
    num_empleado character varying(20) NOT NULL,
    cedula_profesional character varying(30),
    especialidad character varying(100),
    cedula_especialidad character varying(8),
    hora_inicio_turno time without time zone DEFAULT '08:00:00'::time without time zone NOT NULL,
    hora_fin_turno time without time zone DEFAULT '16:00:00'::time without time zone NOT NULL
);


--
-- TOC entry 216 (class 1259 OID 16639)
-- Name: usuarios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usuarios (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    nombre character varying(100) NOT NULL,
    apellido_paterno character varying(50) NOT NULL,
    apellido_materno character varying(50),
    correo character varying(100) NOT NULL,
    contrasenia_hash character varying(255) NOT NULL,
    rol public.sistema_rol NOT NULL,
    fecha_registro timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- TOC entry 4906 (class 0 OID 16840)
-- Dependencies: 224
-- Data for Name: bloqueos_agenda; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.bloqueos_agenda (id, doctor_id, fecha_inicio, fecha_fin, estado, motivo, fecha_creacion) FROM stdin;
\.


--
-- TOC entry 4903 (class 0 OID 16702)
-- Dependencies: 221
-- Data for Name: citas; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.citas (id, paciente_id, doctor_id, consultorio_id, fecha_hora, estado, diagnostico, observaciones, fecha_actualizacion, motivo_cancelacion, tipo_cancelacion, doctor_sustituto_propuesto_id, estado_reubicacion) FROM stdin;
\.


--
-- TOC entry 4901 (class 0 OID 16676)
-- Dependencies: 219
-- Data for Name: consultorios; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.consultorios (id, numero, ubicacion_piso, doctor_asignado_id, especialidad) FROM stdin;
c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33	CONS-101	Piso 1	b1eebc99-9c0b-4ef8-bb6d-6bb9bd380a22	Medicina General
b05d74f2-7600-431e-bc07-b430fa1aafbe	CONS-309	Piso 3	\N	Pediatría
bfbad44b-1374-4005-b49d-1d23c3b6e187	CONS-102	Piso 1	2d77e8e6-064b-410b-b027-266c8ed478ac	Medicina General
9ce54500-0ff8-40e7-a6eb-70559b4b5cba	CONS-201	Piso 2	\N	Dermatología
\.


--
-- TOC entry 4904 (class 0 OID 16805)
-- Dependencies: 222
-- Data for Name: consultorios_doctores; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.consultorios_doctores (consultorio_id, doctor_id) FROM stdin;
c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33	b1eebc99-9c0b-4ef8-bb6d-6bb9bd380a22
bfbad44b-1374-4005-b49d-1d23c3b6e187	2d77e8e6-064b-410b-b027-266c8ed478ac
9ce54500-0ff8-40e7-a6eb-70559b4b5cba	2ee4445c-c96e-47f2-99fa-c062b0f7cf70
b05d74f2-7600-431e-bc07-b430fa1aafbe	6ca32463-75cb-47e2-8ef1-c160aff06086
\.


--
-- TOC entry 4905 (class 0 OID 16820)
-- Dependencies: 223
-- Data for Name: especialidades; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.especialidades (id, nombre) FROM stdin;
5b6a2401-06b2-4877-9634-89effc7071c9	Medicina General
c80d4a8e-a27f-4f18-ac0b-32587f534854	Cardiología
c5a73572-9d5c-4a7c-a28c-752fcec2dfe4	Pediatría
41928b39-8af5-4aa8-b457-2de4e9a8040c	Ginecología y Obstetricia
ba6ad2db-1dce-469b-a994-e3c32ae0f40d	Traumatología y Ortopedia
89f7d904-b61c-477a-9160-60748c611449	Dermatología
470fac18-0245-4735-9624-c037e5ccece9	Oftalmología
98077038-917f-432a-97a0-8a9248c81125	Neurología
b9b94019-47a6-4b92-82c6-95b248e55638	Medicina Interna
b3d9ec32-795d-4e57-915a-c6897feab44b	Endocrinología
\.


--
-- TOC entry 4902 (class 0 OID 16689)
-- Dependencies: 220
-- Data for Name: horarios_consultorios; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.horarios_consultorios (id, consultorio_id, dia_semana, hora_inicio, hora_fin) FROM stdin;
a06c1aab-fb21-49dc-a5d1-7ad9aacb8cb8	c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33	1	08:00:00	20:00:00
063fa079-2525-4b5b-9825-cc16367d5d95	bfbad44b-1374-4005-b49d-1d23c3b6e187	1	08:00:00	16:00:00
77c03801-c61e-4339-98c0-e6a64152def5	9ce54500-0ff8-40e7-a6eb-70559b4b5cba	1	08:00:00	16:00:00
6c6690d2-89df-435c-8d57-73396585639a	b05d74f2-7600-431e-bc07-b430fa1aafbe	1	08:00:00	16:00:00
659a4295-77d2-4b87-a863-b71d95eb08b6	c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33	2	08:00:00	20:00:00
47305b53-d76b-4524-ab64-ce3cf8294e89	bfbad44b-1374-4005-b49d-1d23c3b6e187	2	08:00:00	16:00:00
dfbaeabe-113b-46e0-b9f7-2f1af0648aa7	9ce54500-0ff8-40e7-a6eb-70559b4b5cba	2	08:00:00	16:00:00
2eb86f9f-ee1d-475c-a234-f176e66520d2	b05d74f2-7600-431e-bc07-b430fa1aafbe	2	08:00:00	16:00:00
1bd48161-70a4-425e-a631-14faf0d07c5e	c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33	3	08:00:00	20:00:00
5235877c-1aac-4012-b0d0-5e3df561ccb6	bfbad44b-1374-4005-b49d-1d23c3b6e187	3	08:00:00	16:00:00
4182b507-3560-43f6-9ae9-a3203c01bc5c	9ce54500-0ff8-40e7-a6eb-70559b4b5cba	3	08:00:00	16:00:00
48e5176f-08de-45a1-8d7d-62b9d8cd2802	b05d74f2-7600-431e-bc07-b430fa1aafbe	3	08:00:00	16:00:00
6b477930-cd70-4b92-83ec-7a95bc1262c7	c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33	4	08:00:00	20:00:00
5f2fc41a-6001-4879-beda-68e84aad244a	bfbad44b-1374-4005-b49d-1d23c3b6e187	4	08:00:00	16:00:00
e50ffc9d-9054-4365-838a-7083f10df6d7	9ce54500-0ff8-40e7-a6eb-70559b4b5cba	4	08:00:00	16:00:00
deaf0cfb-f583-4a49-9748-a49ed33df8b6	b05d74f2-7600-431e-bc07-b430fa1aafbe	4	08:00:00	16:00:00
2ae85465-d22b-48b0-ac68-d0a0dfab3f18	c2eebc99-9c0b-4ef8-bb6d-6bb9bd380a33	5	08:00:00	20:00:00
887ceb45-96a5-4ddf-9651-f728d5b3c7ca	bfbad44b-1374-4005-b49d-1d23c3b6e187	5	08:00:00	16:00:00
ff592886-55ac-4309-9536-a00c576c7f29	9ce54500-0ff8-40e7-a6eb-70559b4b5cba	5	08:00:00	16:00:00
56d53443-d75b-4a9f-b0b7-10d7aafc0388	b05d74f2-7600-431e-bc07-b430fa1aafbe	5	08:00:00	16:00:00
\.


--
-- TOC entry 4907 (class 0 OID 16855)
-- Dependencies: 225
-- Data for Name: notificaciones_pacientes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.notificaciones_pacientes (id, paciente_id, cita_id, mensaje, leida, requiere_confirmacion, doctor_sustituto_id, fecha_creacion) FROM stdin;
\.


--
-- TOC entry 4900 (class 0 OID 16664)
-- Dependencies: 218
-- Data for Name: pacientes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.pacientes (usuario_id, num_seguridad_social, fecha_nacimiento, telefono) FROM stdin;
a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11	12345678901	1998-05-15	+52 5512345678
644af8b3-d97a-4a05-8bfe-7aeb7a1f77a3	45182930412	2020-02-01	+52 5541239876
\.


--
-- TOC entry 4899 (class 0 OID 16650)
-- Dependencies: 217
-- Data for Name: personal_salud; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.personal_salud (usuario_id, num_empleado, cedula_profesional, especialidad, cedula_especialidad, hora_inicio_turno, hora_fin_turno) FROM stdin;
b1eebc99-9c0b-4ef8-bb6d-6bb9bd380a22	00000001	39482716	Medicina General	\N	08:00:00	20:00:00
2d77e8e6-064b-410b-b027-266c8ed478ac	00000002	48291034	Medicina General	\N	08:00:00	16:00:00
2ee4445c-c96e-47f2-99fa-c062b0f7cf70	00000003	51928374	Dermatología	82910456	08:00:00	16:00:00
6ca32463-75cb-47e2-8ef1-c160aff06086	00000004	62849102	Pediatría	91827364	08:00:00	16:00:00
\.


--
-- TOC entry 4898 (class 0 OID 16639)
-- Dependencies: 216
-- Data for Name: usuarios; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.usuarios (id, nombre, apellido_paterno, apellido_materno, correo, contrasenia_hash, rol, fecha_registro) FROM stdin;
a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11	Juan	Pérez	\N	juan.paciente@hospital.com	8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92	paciente	2026-10-15 10:03:38.492637
b1eebc99-9c0b-4ef8-bb6d-6bb9bd380a22	Dra. María	Gómez	\N	maria.doctora@hospital.com	8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92	doctor	2026-10-15 10:03:38.492637
2d0f2eb9-afe8-4eba-9349-3c1663c5e247	Administración	Ebersys	\N	admin@hospital.com	8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92	admin	2026-10-22 16:29:38.096413
644af8b3-d97a-4a05-8bfe-7aeb7a1f77a3	Andrea	Morales	Soto	andrea.morales@hospital.com	8bb0cf6eb9b17d0f7d22b456f121257dc1254e1f01665370476383ea776df414	paciente	2026-11-11 09:20:45.950367
2d77e8e6-064b-410b-b027-266c8ed478ac	Dr. Roberto	Sánchez	Vega	roberto.doctor@hospital.com	8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92	doctor	2026-10-21 17:02:14.658458
2ee4445c-c96e-47f2-99fa-c062b0f7cf70	Dr. Giovanni	Herrera	\N	giovanni.doctor@hospital.com	8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92	doctor	2026-11-11 17:07:41.160366
6ca32463-75cb-47e2-8ef1-c160aff06086	Dr. Pedro	Carranza	\N	pedro.doctor@hospital.com	8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92	doctor	2026-11-17 09:51:40.019242
\.


--
-- TOC entry 4738 (class 2606 OID 16849)
-- Name: bloqueos_agenda bloqueos_agenda_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bloqueos_agenda
    ADD CONSTRAINT bloqueos_agenda_pkey PRIMARY KEY (id);


--
-- TOC entry 4730 (class 2606 OID 16711)
-- Name: citas citas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.citas
    ADD CONSTRAINT citas_pkey PRIMARY KEY (id);


--
-- TOC entry 4732 (class 2606 OID 16809)
-- Name: consultorios_doctores consultorios_doctores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consultorios_doctores
    ADD CONSTRAINT consultorios_doctores_pkey PRIMARY KEY (consultorio_id, doctor_id);


--
-- TOC entry 4724 (class 2606 OID 16683)
-- Name: consultorios consultorios_numero_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consultorios
    ADD CONSTRAINT consultorios_numero_key UNIQUE (numero);


--
-- TOC entry 4726 (class 2606 OID 16681)
-- Name: consultorios consultorios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consultorios
    ADD CONSTRAINT consultorios_pkey PRIMARY KEY (id);


--
-- TOC entry 4734 (class 2606 OID 16827)
-- Name: especialidades especialidades_nombre_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.especialidades
    ADD CONSTRAINT especialidades_nombre_key UNIQUE (nombre);


--
-- TOC entry 4736 (class 2606 OID 16825)
-- Name: especialidades especialidades_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.especialidades
    ADD CONSTRAINT especialidades_pkey PRIMARY KEY (id);


--
-- TOC entry 4728 (class 2606 OID 16696)
-- Name: horarios_consultorios horarios_consultorios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.horarios_consultorios
    ADD CONSTRAINT horarios_consultorios_pkey PRIMARY KEY (id);


--
-- TOC entry 4740 (class 2606 OID 16865)
-- Name: notificaciones_pacientes notificaciones_pacientes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notificaciones_pacientes
    ADD CONSTRAINT notificaciones_pacientes_pkey PRIMARY KEY (id);


--
-- TOC entry 4720 (class 2606 OID 16670)
-- Name: pacientes pacientes_num_seguridad_social_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pacientes
    ADD CONSTRAINT pacientes_num_seguridad_social_key UNIQUE (num_seguridad_social);


--
-- TOC entry 4722 (class 2606 OID 16668)
-- Name: pacientes pacientes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pacientes
    ADD CONSTRAINT pacientes_pkey PRIMARY KEY (usuario_id);


--
-- TOC entry 4714 (class 2606 OID 16658)
-- Name: personal_salud personal_salud_cedula_profesional_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personal_salud
    ADD CONSTRAINT personal_salud_cedula_profesional_key UNIQUE (cedula_profesional);


--
-- TOC entry 4716 (class 2606 OID 16656)
-- Name: personal_salud personal_salud_num_empleado_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personal_salud
    ADD CONSTRAINT personal_salud_num_empleado_key UNIQUE (num_empleado);


--
-- TOC entry 4718 (class 2606 OID 16654)
-- Name: personal_salud personal_salud_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personal_salud
    ADD CONSTRAINT personal_salud_pkey PRIMARY KEY (usuario_id);


--
-- TOC entry 4710 (class 2606 OID 16649)
-- Name: usuarios usuarios_correo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_correo_key UNIQUE (correo);


--
-- TOC entry 4712 (class 2606 OID 16647)
-- Name: usuarios usuarios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_pkey PRIMARY KEY (id);


--
-- TOC entry 4751 (class 2606 OID 16850)
-- Name: bloqueos_agenda bloqueos_agenda_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bloqueos_agenda
    ADD CONSTRAINT bloqueos_agenda_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.personal_salud(usuario_id) ON DELETE CASCADE;


--
-- TOC entry 4745 (class 2606 OID 16722)
-- Name: citas citas_consultorio_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.citas
    ADD CONSTRAINT citas_consultorio_id_fkey FOREIGN KEY (consultorio_id) REFERENCES public.consultorios(id);


--
-- TOC entry 4746 (class 2606 OID 16717)
-- Name: citas citas_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.citas
    ADD CONSTRAINT citas_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.personal_salud(usuario_id);


--
-- TOC entry 4747 (class 2606 OID 16835)
-- Name: citas citas_doctor_sustituto_propuesto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.citas
    ADD CONSTRAINT citas_doctor_sustituto_propuesto_id_fkey FOREIGN KEY (doctor_sustituto_propuesto_id) REFERENCES public.personal_salud(usuario_id);


--
-- TOC entry 4748 (class 2606 OID 16712)
-- Name: citas citas_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.citas
    ADD CONSTRAINT citas_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES public.pacientes(usuario_id);


--
-- TOC entry 4743 (class 2606 OID 16684)
-- Name: consultorios consultorios_doctor_asignado_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consultorios
    ADD CONSTRAINT consultorios_doctor_asignado_id_fkey FOREIGN KEY (doctor_asignado_id) REFERENCES public.personal_salud(usuario_id) ON DELETE SET NULL;


--
-- TOC entry 4749 (class 2606 OID 16810)
-- Name: consultorios_doctores consultorios_doctores_consultorio_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consultorios_doctores
    ADD CONSTRAINT consultorios_doctores_consultorio_id_fkey FOREIGN KEY (consultorio_id) REFERENCES public.consultorios(id) ON DELETE CASCADE;


--
-- TOC entry 4750 (class 2606 OID 16815)
-- Name: consultorios_doctores consultorios_doctores_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.consultorios_doctores
    ADD CONSTRAINT consultorios_doctores_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.personal_salud(usuario_id) ON DELETE CASCADE;


--
-- TOC entry 4744 (class 2606 OID 16697)
-- Name: horarios_consultorios horarios_consultorios_consultorio_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.horarios_consultorios
    ADD CONSTRAINT horarios_consultorios_consultorio_id_fkey FOREIGN KEY (consultorio_id) REFERENCES public.consultorios(id) ON DELETE CASCADE;


--
-- TOC entry 4752 (class 2606 OID 16871)
-- Name: notificaciones_pacientes notificaciones_pacientes_cita_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notificaciones_pacientes
    ADD CONSTRAINT notificaciones_pacientes_cita_id_fkey FOREIGN KEY (cita_id) REFERENCES public.citas(id) ON DELETE CASCADE;


--
-- TOC entry 4753 (class 2606 OID 16876)
-- Name: notificaciones_pacientes notificaciones_pacientes_doctor_sustituto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notificaciones_pacientes
    ADD CONSTRAINT notificaciones_pacientes_doctor_sustituto_id_fkey FOREIGN KEY (doctor_sustituto_id) REFERENCES public.personal_salud(usuario_id);


--
-- TOC entry 4754 (class 2606 OID 16866)
-- Name: notificaciones_pacientes notificaciones_pacientes_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notificaciones_pacientes
    ADD CONSTRAINT notificaciones_pacientes_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES public.pacientes(usuario_id) ON DELETE CASCADE;


--
-- TOC entry 4742 (class 2606 OID 16671)
-- Name: pacientes pacientes_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pacientes
    ADD CONSTRAINT pacientes_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- TOC entry 4741 (class 2606 OID 16659)
-- Name: personal_salud personal_salud_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personal_salud
    ADD CONSTRAINT personal_salud_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;


-- Completed on 2026-12-07 07:38:08

--
-- PostgreSQL database dump complete
--


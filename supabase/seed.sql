-- =========================================================
-- COLLABLAB | INITIAL SKILLS CATALOG SEED
-- Optional starter skills across categories (safe to re-run).
-- =========================================================

insert into public.skills (name, category)
values
  ('JavaScript', 'Frontend'),
  ('React', 'Frontend'),
  ('Next.js', 'Frontend'),
  ('Tailwind CSS', 'Frontend'),
  ('HTML/CSS', 'Frontend'),
  ('TypeScript', 'Frontend'),
  ('Vue.js', 'Frontend'),
  ('Node.js', 'Backend'),
  ('Express.js', 'Backend'),
  ('Python', 'Backend'),
  ('Django', 'Backend'),
  ('FastAPI', 'Backend'),
  ('Java', 'Backend'),
  ('Spring Boot', 'Backend'),
  ('REST APIs', 'Backend'),
  ('GraphQL', 'Backend'),
  ('PostgreSQL', 'Database'),
  ('Supabase', 'Database'),
  ('MongoDB', 'Database'),
  ('Redis', 'Database'),
  ('SQL', 'Database'),
  ('UI/UX Design', 'Design'),
  ('Figma', 'Design'),
  ('Wireframing', 'Design'),
  ('Design Systems', 'Design'),
  ('Prototyping', 'Design'),
  ('React Native', 'Mobile'),
  ('Flutter', 'Mobile'),
  ('Android', 'Mobile'),
  ('iOS', 'Mobile'),
  ('Data Analysis', 'Data & AI'),
  ('Machine Learning', 'Data & AI'),
  ('Pandas', 'Data & AI'),
  ('Data Visualization', 'Data & AI'),
  ('Docker', 'DevOps & Cloud'),
  ('Git & GitHub', 'DevOps & Cloud'),
  ('CI/CD', 'DevOps & Cloud'),
  ('Vercel', 'DevOps & Cloud'),
  ('AWS', 'DevOps & Cloud'),
  ('Unit Testing', 'QA & Testing'),
  ('Playwright', 'QA & Testing'),
  ('Product Management', 'Product'),
  ('Technical Writing', 'Content'),
  ('Agile / Scrum', 'Product')
on conflict (name) do update
set category = excluded.category;

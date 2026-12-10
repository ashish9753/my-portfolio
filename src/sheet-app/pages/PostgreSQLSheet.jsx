import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Footer from '../components/Footer';
import ThemeToggle from '../components/ThemeToggle';

const sections = [
  {
    title: 'PostgreSQL Basics',
    intro: 'PostgreSQL is an open source relational database known for standards compliant SQL, reliable transactions, and extensible data types. A server can host multiple databases; each database contains schemas, tables, views, and other objects.',
    examples: [
      ['Connect with psql', 'psql -U postgres -d school'],
      ['Useful psql commands', '\\l                 -- list databases\n\\c school          -- connect to a database\n\\dt                -- list tables in the current schema\n\\d students        -- describe a table\n\\q                 -- quit'],
      ['Create a database', 'CREATE DATABASE school;']
    ],
    takeaway: 'Unquoted identifiers are folded to lowercase. Use double quotes only when you need a case-sensitive or otherwise unusual identifier.'
  },
  {
    title: 'Data Types and Table Design',
    intro: 'Choose a type that matches the data and its validation rules. PostgreSQL offers standard SQL types plus useful native types such as UUID, arrays, JSONB, and ranges.',
    examples: [
      ['Common types', 'smallint, integer, bigint       -- whole numbers\nnumeric(10, 2)                 -- exact decimal, e.g. money\nreal, double precision         -- approximate decimals\ntext, varchar(120), char(2)    -- strings\nboolean                        -- true / false\ndate, time, timestamp, timestamptz\nuuid, jsonb'],
      ['Create a table', 'CREATE TABLE students (\n  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  email       text NOT NULL UNIQUE,\n  full_name   text NOT NULL,\n  grade       numeric(5, 2) CHECK (grade BETWEEN 0 AND 100),\n  active      boolean NOT NULL DEFAULT true,\n  created_at  timestamptz NOT NULL DEFAULT now()\n);'],
      ['Add a foreign key', 'CREATE TABLE enrollments (\n  student_id bigint REFERENCES students(id) ON DELETE CASCADE,\n  course     text NOT NULL,\n  PRIMARY KEY (student_id, course)\n);']
    ],
    takeaway: 'Use identity columns for generated numeric keys, timestamptz for real-world instants, and explicit constraints to keep invalid data out.'
  },
  {
    title: 'CRUD and Returning Rows',
    intro: 'INSERT, SELECT, UPDATE, and DELETE work as expected, with PostgreSQL adding RETURNING so a statement can return changed rows without a second query.',
    examples: [
      ['Insert and return the new row', "INSERT INTO students (email, full_name)\nVALUES ('ava@example.com', 'Ava Chen')\nRETURNING id, created_at;"],
      ['Filter, sort, and limit', 'SELECT id, full_name, grade\nFROM students\nWHERE active = true AND grade >= 80\nORDER BY grade DESC, full_name ASC\nLIMIT 10;'],
      ['Update and delete safely', "UPDATE students\nSET grade = 92.5\nWHERE id = 7\nRETURNING id, grade;\n\nDELETE FROM students\nWHERE active = false\nRETURNING id, email;"]
    ],
    takeaway: 'Always check the WHERE clause on UPDATE and DELETE. RETURNING makes it easy to inspect exactly which rows changed.'
  },
  {
    title: 'Joins, Aggregates, and NULL',
    intro: 'Use joins to combine related rows and aggregate functions to summarize them. NULL means unknown or missing, so test it with IS NULL rather than = NULL.',
    examples: [
      ['Join students to their enrollments', 'SELECT s.full_name, e.course\nFROM students AS s\nJOIN enrollments AS e ON e.student_id = s.id\nORDER BY s.full_name;'],
      ['Group and filter aggregate results', 'SELECT course, count(*) AS students\nFROM enrollments\nGROUP BY course\nHAVING count(*) >= 10\nORDER BY students DESC;'],
      ['NULL and safe defaults', "SELECT full_name\nFROM students\nWHERE grade IS NULL;\n\nSELECT COALESCE(grade, 0) AS grade_or_zero\nFROM students;"]
    ],
    takeaway: 'WHERE filters rows before grouping; HAVING filters groups after aggregation. COUNT(column) ignores NULL, while COUNT(*) counts rows.'
  },
  {
    title: 'Constraints and Relationships',
    intro: 'Constraints enforce rules at the database boundary, even when data is written by different applications or jobs.',
    examples: [
      ['Add a named constraint', 'ALTER TABLE students\nADD CONSTRAINT grade_nonnegative CHECK (grade >= 0);'],
      ['Common constraints', 'PRIMARY KEY  -- unique row identity; also NOT NULL\nFOREIGN KEY  -- referenced row must exist\nUNIQUE       -- no duplicate key values\nNOT NULL     -- a value is required\nCHECK        -- a Boolean condition must pass\nDEFAULT      -- value supplied when omitted'],
      ['Upsert on a unique key', "INSERT INTO students (email, full_name)\nVALUES ('ava@example.com', 'Ava Chen')\nON CONFLICT (email) DO UPDATE\nSET full_name = EXCLUDED.full_name\nRETURNING id, full_name;"]
    ],
    takeaway: 'A foreign key can define ON DELETE behavior such as RESTRICT, SET NULL, or CASCADE. Choose the behavior to match the relationship.'
  },
  {
    title: 'Transactions and Concurrency',
    intro: 'Transactions make a group of changes atomic. PostgreSQL uses MVCC so readers generally do not block writers, while row locks coordinate conflicting updates.',
    examples: [
      ['Transfer funds atomically', 'BEGIN;\n\nUPDATE accounts SET balance = balance - 50 WHERE id = 1;\nUPDATE accounts SET balance = balance + 50 WHERE id = 2;\n\nCOMMIT; -- use ROLLBACK if a step fails'],
      ['Lock rows before a critical change', 'BEGIN;\nSELECT balance FROM accounts WHERE id = 1 FOR UPDATE;\nUPDATE accounts SET balance = balance - 50 WHERE id = 1;\nCOMMIT;'],
      ['Isolation levels', 'READ COMMITTED     -- default; each statement sees a fresh snapshot\nREPEATABLE READ    -- stable transaction snapshot\nSERIALIZABLE       -- strongest check; retry serialization failures']
    ],
    takeaway: 'Keep transactions short. When using SERIALIZABLE, applications should be prepared to retry a transaction that fails with a serialization error.'
  },
  {
    title: 'Indexes and Query Plans',
    intro: 'Indexes can speed up reads and enforce uniqueness, but they use storage and add work to writes. Use EXPLAIN to inspect the plan and EXPLAIN ANALYZE to run and measure a query.',
    examples: [
      ['B-tree and composite indexes', 'CREATE INDEX students_grade_idx ON students (grade DESC);\nCREATE INDEX enrollments_student_course_idx\n  ON enrollments (student_id, course);\nCREATE UNIQUE INDEX students_email_idx ON students (email);'],
      ['Inspect a query plan', 'EXPLAIN (ANALYZE, BUFFERS)\nSELECT * FROM students WHERE email = \'ava@example.com\';'],
      ['Other useful index types', 'GIN      -- JSONB, arrays, and full-text search\nGiST     -- ranges, geometric data, and exclusion constraints\nBRIN     -- very large tables with naturally ordered values\nPartial  -- only rows matching a WHERE predicate']
    ],
    takeaway: 'A multicolumn B-tree index is most useful when filters use its leading columns. EXPLAIN ANALYZE executes the query, so consider side effects and workload before using it.'
  },
  {
    title: 'CTEs and Window Functions',
    intro: 'Common table expressions name intermediate query results. Window functions calculate across related rows without collapsing them into one row per group.',
    examples: [
      ['CTE for a readable summary', 'WITH course_counts AS (\n  SELECT course, count(*) AS total\n  FROM enrollments\n  GROUP BY course\n)\nSELECT course, total\nFROM course_counts\nWHERE total >= 10;'],
      ['Rank students within each course', 'SELECT course, student_id, grade,\n       rank() OVER (PARTITION BY course ORDER BY grade DESC) AS course_rank\nFROM course_grades;'],
      ['Running total', 'SELECT paid_at, amount,\n       sum(amount) OVER (ORDER BY paid_at) AS running_total\nFROM payments;']
    ],
    takeaway: 'GROUP BY reduces each group to a row. A window function keeps the original rows and adds a calculated value alongside them.'
  },
  {
    title: 'JSONB, Arrays, and Full-Text Search',
    intro: 'PostgreSQL supports structured relational data alongside flexible document and search features. Use these types when their operators and indexes fit the access pattern.',
    examples: [
      ['Query JSONB', "CREATE TABLE events (id bigint GENERATED ALWAYS AS IDENTITY, payload jsonb NOT NULL);\n\nSELECT payload ->> 'type' AS event_type\nFROM events\nWHERE payload @> '{\"type\": \"signup\"}';"],
      ['Index JSONB containment queries', 'CREATE INDEX events_payload_gin ON events USING GIN (payload);'],
      ['Full-text search', "SELECT id, title\nFROM articles\nWHERE to_tsvector('english', title || ' ' || body)\n      @@ plainto_tsquery('english', 'database indexing');"]
    ],
    takeaway: 'The JSONB operators -> and ->> extract JSON values; ->> returns text. Prefer normal columns for fields that need strong constraints and frequent joins.'
  },
  {
    title: 'PostgreSQL and MySQL: Quick Differences',
    intro: 'Both systems support relational tables, transactions, indexes, and standard SQL. These common differences matter when moving queries or schema between them.',
    examples: [
      ['Generated IDs', '-- PostgreSQL\nid bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY\n\n-- MySQL\nid bigint AUTO_INCREMENT PRIMARY KEY'],
      ['Upsert syntax', '-- PostgreSQL\nINSERT INTO t (id, value) VALUES (1, \'a\')\nON CONFLICT (id) DO UPDATE SET value = EXCLUDED.value;\n\n-- MySQL\nINSERT INTO t (id, value) VALUES (1, \'a\')\nON DUPLICATE KEY UPDATE value = VALUES(value);'],
      ['Other differences to remember', 'PostgreSQL: RETURNING, rich native types, partial indexes,\n  DISTINCT ON, and strong standards support.\nMySQL: AUTO_INCREMENT, backtick quoting, and engine choices\n  such as InnoDB.\nCheck date/time, JSON, collation, and DDL behavior during migrations.']
    ],
    takeaway: 'Treat migrations as behavior changes to verify, not just syntax substitutions. Recheck constraints, time zones, collations, and query plans.'
  },
  {
    title: 'Roles, Backup, and Maintenance',
    intro: 'Use separate roles for ownership and application access, keep privileges narrow, and plan backups and maintenance as part of running the database.',
    examples: [
      ['Create a login role and grant access', "CREATE ROLE app_user LOGIN PASSWORD 'replace-with-a-secret';\nGRANT CONNECT ON DATABASE school TO app_user;\nGRANT USAGE ON SCHEMA public TO app_user;\nGRANT SELECT, INSERT, UPDATE, DELETE\n  ON ALL TABLES IN SCHEMA public TO app_user;"],
      ['Logical backup and restore', 'pg_dump -Fc -d school -f school.dump\ncreatedb school_restore\npg_restore -d school_restore school.dump'],
      ['Statistics and cleanup', 'ANALYZE students;   -- refresh planner statistics\nVACUUM students;    -- reclaim reusable space and maintain visibility\nREINDEX INDEX students_email_idx; -- rebuild an index when needed']
    ],
    takeaway: 'Do not put real passwords in SQL files or source control. Logical dumps are useful for migration and recovery; production recovery plans also need tested backups and appropriate WAL archiving.'
  }
];

function PostgreSQLSheet({ auth, setAuth }) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSections, setExpandedSections] = useState({ 'PostgreSQL Basics': true });

  const filteredSections = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return sections;
    return sections.filter((section) =>
      [section.title, section.intro, section.takeaway, ...section.examples.flat()].join(' ').toLowerCase().includes(query)
    );
  }, [searchQuery]);

  const completedCount = sections.filter((section) => expandedSections[section.title]).length;
  const progressPercentage = Math.round((completedCount / sections.length) * 100);
  const toggleSection = (title) => setExpandedSections((previous) => ({ ...previous, [title]: !previous[title] }));

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setAuth({ isAuthenticated: false, user: null, token: null });
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <header className="border-b border-gray-800 bg-black/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center gap-4">
            <div className="flex items-center space-x-4">
              <Link to="/sheet" aria-label="Back to sheets" className="text-indigo-400 hover:text-indigo-300 transition-colors">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
              </Link>
              <h1 className="text-xl sm:text-2xl font-bold"><span className="text-indigo-400">PostgreSQL</span> Interview Prep</h1>
            </div>
            <div className="flex items-center space-x-3 sm:space-x-4"><ThemeToggle /><span className="hidden sm:inline text-gray-400">{auth.user?.username}</span><button onClick={handleLogout} className="px-3 sm:px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors">Logout</button></div>
          </div>
        </div>
      </header>

      <section className="bg-[#0a0a0a] border-b border-[#2a2a2a]" aria-label="Study progress">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="bg-[#1a1a1a] p-4 rounded-lg border border-[#2a2a2a]"><div className="text-gray-400 text-sm">Study sections</div><div className="text-2xl font-bold text-white">{sections.length}</div></div>
            <div className="bg-[#1a1a1a] p-4 rounded-lg border border-[#2a2a2a]"><div className="text-gray-400 text-sm">Sections reviewed</div><div className="text-2xl font-bold text-indigo-400">{completedCount}</div></div>
            <div className="bg-[#1a1a1a] p-4 rounded-lg border border-[#2a2a2a]"><div className="text-gray-400 text-sm">Review progress</div><div className="text-2xl font-bold text-indigo-400">{progressPercentage}%</div></div>
          </div>
          <div className="mt-4"><div className="flex justify-between text-sm text-gray-400 mb-2"><span>Open a section to mark it as reviewed</span><span>{progressPercentage}%</span></div><div className="w-full bg-[#2a2a2a] rounded-full h-2"><div className="bg-indigo-400 h-2 rounded-full transition-all duration-300" style={{ width: `${progressPercentage}%` }} /></div></div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <label className="sr-only" htmlFor="postgresql-search">Search PostgreSQL notes</label>
        <div className="relative"><input id="postgresql-search" type="search" placeholder="Search PostgreSQL notes..." value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-4 py-3 pl-12 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-400 transition-colors" /><svg aria-hidden="true" className="w-5 h-5 text-gray-500 absolute left-4 top-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg></div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        {filteredSections.length === 0 ? <p className="text-center text-gray-400 py-12">No PostgreSQL notes match “{searchQuery}”.</p> : filteredSections.map((section) => {
          const isExpanded = Boolean(expandedSections[section.title]);
          return (
            <section key={section.title} className="mb-5 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] overflow-hidden">
              <h2>
                <button type="button" aria-expanded={isExpanded} onClick={() => toggleSection(section.title)} className="w-full px-4 py-4 text-left text-lg font-bold text-indigo-400 flex items-center justify-between gap-4 hover:bg-[#252525] transition-colors">
                  <span>{section.title}</span>
                  <span className="flex items-center gap-3"><span className="text-xs font-normal text-gray-500">{section.examples.length} examples</span><svg className={`w-5 h-5 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg></span>
                </button>
              </h2>
              {isExpanded && <div className="px-4 pb-5 border-t border-[#2a2a2a]"><p className="text-gray-300 leading-relaxed mt-4 mb-4">{section.intro}</p><div className="space-y-4">{section.examples.map(([label, code]) => <div key={label}><h3 className="text-sm font-semibold text-gray-300 mb-2">{label}</h3><pre className="overflow-x-auto rounded-lg border border-[#303030] bg-[#090909] p-4 text-sm leading-relaxed text-emerald-200"><code>{code}</code></pre></div>)}</div><div className="mt-4 rounded-lg border border-indigo-400/20 bg-indigo-400/5 p-4 text-sm text-gray-300"><span className="font-semibold text-indigo-300">Key point: </span>{section.takeaway}</div></div>}
            </section>
          );
        })}
      </main>
      <Footer />
    </div>
  );
}

export default PostgreSQLSheet;

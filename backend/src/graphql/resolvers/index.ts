import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../../config/database';
import { AuthUser } from '../../middleware/auth';

const STAGES = [
  'Documents Requested',
  'Documents Submitted',
  'Right-to-Work Verified',
  'Sponsorship Applied',
  'Visa Approved',
  'Onboarded',
];

console.log('STAGES', STAGES);

const resolvers = {
  Query: {
    me: async (_: any, __: any, context: { user: AuthUser | null }) => {
      if (!context.user) throw new Error('Not authenticated');
      const result = await pool.query('SELECT * FROM users WHERE id = $1', [context.user.id]);
      return result.rows[0];
    },

    workers: async (_: any, __: any, context: { user: AuthUser | null }) => {
  if (!context.user) throw new Error('Not authenticated');
  const result = await pool.query(
    'SELECT * FROM workers WHERE user_id = $1 ORDER BY created_at DESC',
    [context.user.id]
  );
  console.log('Fetched workers for user', context.user.id, 'result:', result.rows);
  return result.rows.map((row: any) => ({
    ...row,
    jobTitle: row.job_title,
    visaType: row.visa_type,
    visaExpiry: row.visa_expiry ? new Date(row.visa_expiry).toISOString().split('T')[0] : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
},

    worker: async (_: any, { id }: { id: string }, context: { user: AuthUser | null }) => {
  if (!context.user) throw new Error('Not authenticated');
  const result = await pool.query(
    'SELECT * FROM workers WHERE id = $1 AND user_id = $2',
    [id, context.user.id]
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    ...row,
    jobTitle: row.job_title,
    visaType: row.visa_type,
    visaExpiry: row.visa_expiry ? new Date(row.visa_expiry).toISOString().split('T')[0] : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
},

    getAIInsight: async (_: any, { workerId }: { workerId: string }, context: { user: AuthUser | null }) => {
      if (!context.user) throw new Error('Not authenticated');

      const workerResult = await pool.query('SELECT * FROM workers WHERE id = $1', [workerId]);
      const worker = workerResult.rows[0];
      if (!worker) throw new Error('Worker not found');

      const tasksResult = await pool.query(
        'SELECT * FROM tasks WHERE worker_id = $1',
        [workerId]
      );
      const tasks = tasksResult.rows;
      const completedTasks = tasks.filter((t: any) => t.completed).length;

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY as string,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 500,
          messages: [
            {
              role: 'user',
              content: `You are a compliance assistant for a workforce onboarding system. 
              A worker named ${worker.name} is currently at stage: "${worker.stage}".
              They have ${completedTasks} of ${tasks.length} tasks completed.
              Visa type: ${worker.visa_type || 'not specified'}.
              Visa expiry: ${worker.visa_expiry || 'not specified'}.
              
              Give a brief insight about their onboarding status and 3 specific next steps to move them forward. 
              Keep it concise and practical.`,
            },
          ],
        }),
      });

      const data = await response.json() as any;
      const message = data?.content?.[0]?.text || data?.completion || JSON.stringify(data);

      const lines = message.split('\n').filter((l: string) => l.trim());
      const suggestions = lines.slice(1, 4);

      return {
        message: lines[0],
        suggestions,
      };
    },

    askAI: async (_: any, { question }: { question: string }, context: { user: AuthUser | null }) => {
      if (!context.user) throw new Error('Not authenticated');

      const workersResult = await pool.query(
        'SELECT * FROM workers WHERE user_id = $1',
        [context.user.id]
      );
      const workers = workersResult.rows;

      const workerSummary = workers.map((w: any) =>
        `${w.name} (${w.job_title || 'unknown role'}) - Stage: ${w.stage}, Visa: ${w.visa_type || 'unknown'}, Expires: ${w.visa_expiry || 'unknown'}`
      ).join('\n');

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY as string,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 500,
          messages: [
            {
              role: 'user',
              content: `You are a compliance assistant. Here is the current workforce data:\n\n${workerSummary}\n\nAnswer this question: ${question}`,
            },
          ],
        }),
      });

      const data = await response.json() as any;
      const message = data?.content?.[0]?.text || data?.completion || JSON.stringify(data);

      return {
        message,
        suggestions: [],
      };
    },
  },

  Mutation: {
    signup: async (_: any, { name, email, password, organisation }: any) => {
      const existing = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
      if (existing.rows.length > 0) throw new Error('Email already in use');

      const hashedPassword = await bcrypt.hash(password, 12);
      const result = await pool.query(
        'INSERT INTO users (name, email, password, organisation) VALUES ($1, $2, $3, $4) RETURNING *',
        [name, email, hashedPassword, organisation]
      );

      const user = result.rows[0];
      const token = jwt.sign(
        { id: user.id, email: user.email, name: user.name },
        process.env.JWT_SECRET as string,
        { expiresIn: '7d' }
      );

      return { token, user };
    },

    login: async (_: any, { email, password }: any) => {
      const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
      const user = result.rows[0];
      if (!user) throw new Error('Invalid email or password');

      const valid = await bcrypt.compare(password, user.password);
      if (!valid) throw new Error('Invalid email or password');

      const token = jwt.sign(
        { id: user.id, email: user.email, name: user.name },
        process.env.JWT_SECRET as string,
        { expiresIn: '7d' }
      );

      return { token, user };
    },

    createWorker: async (_: any, args: any, context: { user: AuthUser | null }) => {
      if (!context.user) throw new Error('Not authenticated');

      console.log('Creating worker for user', context.user.id, 'with args', args);

      const result = await pool.query(
        `INSERT INTO workers (user_id, name, email, phone, nationality, job_title, visa_type, visa_expiry, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
        [context.user.id, args.name, args.email, args.phone, args.nationality, args.jobTitle, args.visaType, args.visaExpiry, args.notes]
      );

      const worker = result.rows[0];

      // Auto-create default tasks based on stage
      const defaultTasks = [
        'Collect passport copy',
        'Verify right-to-work documents',
        'Submit Home Office application',
        'Confirm visa approval',
        'Complete onboarding paperwork',
      ];

      for (const title of defaultTasks) {
        await pool.query(
          'INSERT INTO tasks (worker_id, title) VALUES ($1, $2)',
          [worker.id, title]
        );
      }

      return worker;
    },

    updateWorkerStage: async (_: any, { id, stage }: any, context: { user: AuthUser | null }) => {
      if (!context.user) throw new Error('Not authenticated');
      if (!STAGES.includes(stage)) throw new Error('Invalid stage');

      const result = await pool.query(
        'UPDATE workers SET stage = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3 RETURNING *',
        [stage, id, context.user.id]
      );
      return result.rows[0];
    },

    updateWorker: async (_: any, { id, ...args }: any, context: { user: AuthUser | null }) => {
      if (!context.user) throw new Error('Not authenticated');

      const result = await pool.query(
        `UPDATE workers SET 
          name = COALESCE($1, name),
          email = COALESCE($2, email),
          phone = COALESCE($3, phone),
          nationality = COALESCE($4, nationality),
          job_title = COALESCE($5, job_title),
          visa_type = COALESCE($6, visa_type),
          visa_expiry = COALESCE($7, visa_expiry),
          notes = COALESCE($8, notes),
          updated_at = NOW()
        WHERE id = $9 AND user_id = $10 RETURNING *`,
        [args.name, args.email, args.phone, args.nationality, args.jobTitle, args.visaType, args.visaExpiry, args.notes, id, context.user.id]
      );
      return result.rows[0];
    },

    deleteWorker: async (_: any, { id }: any, context: { user: AuthUser | null }) => {
      if (!context.user) throw new Error('Not authenticated');
      await pool.query('DELETE FROM workers WHERE id = $1 AND user_id = $2', [id, context.user.id]);
      return true;
    },

    createTask: async (_: any, { workerId, title }: any, context: { user: AuthUser | null }) => {
      if (!context.user) throw new Error('Not authenticated');
      const result = await pool.query(
        'INSERT INTO tasks (worker_id, title) VALUES ($1, $2) RETURNING *',
        [workerId, title]
      );
      return result.rows[0];
    },

    toggleTask: async (_: any, { id }: any, context: { user: AuthUser | null }) => {
      if (!context.user) throw new Error('Not authenticated');
      const result = await pool.query(
        'UPDATE tasks SET completed = NOT completed WHERE id = $1 RETURNING *',
        [id]
      );
      return result.rows[0];
    },

    createDocument: async (_: any, { workerId, name }: any, context: { user: AuthUser | null }) => {
      if (!context.user) throw new Error('Not authenticated');
      const result = await pool.query(
        'INSERT INTO documents (worker_id, name) VALUES ($1, $2) RETURNING *',
        [workerId, name]
      );
      return result.rows[0];
    },

    updateDocumentStatus: async (_: any, { id, status }: any, context: { user: AuthUser | null }) => {
      if (!context.user) throw new Error('Not authenticated');
      const result = await pool.query(
        'UPDATE documents SET status = $1 WHERE id = $2 RETURNING *',
        [status, id]
      );
      return result.rows[0];
    },
  },

  Worker: {
    tasks: async (parent: any) => {
      const result = await pool.query('SELECT * FROM tasks WHERE worker_id = $1', [parent.id]);
      return result.rows;
    },
    documents: async (parent: any) => {
      const result = await pool.query('SELECT * FROM documents WHERE worker_id = $1', [parent.id]);
      return result.rows;
    },
  },
};

export default resolvers;
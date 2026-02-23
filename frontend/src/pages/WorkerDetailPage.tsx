import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@apollo/client/react';
import { GET_WORKER, TOGGLE_TASK, CREATE_TASK, UPDATE_DOCUMENT_STATUS, GET_AI_INSIGHT, UPDATE_WORKER_STAGE } from '../graphql/queries';
import Navbar from '../components/Navbar';

const STAGES = ['Documents Requested', 'Documents Submitted', 'Right-to-Work Verified', 'Sponsorship Applied', 'Visa Approved', 'Onboarded'];
const STAGE_COLORS: Record<string, string> = {
  'Documents Requested': '#e53e3e', 'Documents Submitted': '#dd6b20',
  'Right-to-Work Verified': '#d69e2e', 'Sponsorship Applied': '#3182ce',
  'Visa Approved': '#805ad5', 'Onboarded': '#38a169',
};

export default function WorkerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [newTask, setNewTask] = useState('');
  const [aiInsight, setAiInsight] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const { data, loading, refetch } = useQuery<{ worker: any }>(GET_WORKER, { variables: { id } });
  const [toggleTask] = useMutation(TOGGLE_TASK);
  const [createTask] = useMutation(CREATE_TASK);
  const [updateDocStatus] = useMutation(UPDATE_DOCUMENT_STATUS);
  const [updateStage] = useMutation(UPDATE_WORKER_STAGE);
  const { refetch: fetchInsight } = useQuery(GET_AI_INSIGHT, { variables: { workerId: id }, skip: true });

  const handleToggleTask = async (taskId: string) => {
    await toggleTask({ variables: { id: taskId } });
    refetch();
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    await createTask({ variables: { workerId: id, title: newTask } });
    setNewTask('');
    refetch();
  };

  const handleDocStatus = async (docId: string, status: string) => {
    await updateDocStatus({ variables: { id: docId, status } });
    refetch();
  };

  const handleStageChange = async (stage: string) => {
    await updateStage({ variables: { id, stage } });
    refetch();
  };

  const handleGetInsight = async () => {
    setAiLoading(true);
    try {
      const { data } = await fetchInsight({ workerId: id });
      const insight = (data as any)?.getAIInsight;
      setAiInsight(insight.message + (insight.suggestions?.length ? '\n\nNext steps:\n• ' + insight.suggestions.join('\n• ') : ''));
    } catch (err: any) {
      setAiInsight('Error: ' + err.message);
    }
    setAiLoading(false);
  };

  if (loading) return <div style={{ padding: 60, textAlign: 'center' }}>Loading...</div>;

  const worker = data?.worker;
  if (!worker) return <div style={{ padding: 60, textAlign: 'center' }}>Worker not found</div>;

  const completedTasks = worker.tasks?.filter((t: any) => t.completed).length || 0;
  const totalTasks = worker.tasks?.length || 0;
  const progress = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

  return (
    <div style={{ minHeight: '100vh', background: '#f7f8fa' }}>
      <Navbar />
      <div style={styles.container}>
        {/* Header */}
        <div style={styles.header}>
          <button style={styles.backButton} onClick={() => navigate('/dashboard')}>← Back</button>
          <div style={styles.headerInfo}>
            <div style={styles.bigAvatar}>{worker.name.charAt(0)}</div>
            <div>
              <h1 style={styles.workerName}>{worker.name}</h1>
              <p style={styles.workerMeta}>{worker.jobTitle} · {worker.nationality} · {worker.email}</p>
            </div>
          </div>
        </div>

        <div style={styles.grid}>
          {/* Left Column */}
          <div style={styles.leftCol}>
            {/* Stage */}
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Current Stage</h3>
              <div style={{ ...styles.stageBadge, background: STAGE_COLORS[worker.stage] + '20', color: STAGE_COLORS[worker.stage], borderColor: STAGE_COLORS[worker.stage] }}>
                {worker.stage}
              </div>
              <select style={styles.stageSelect} value={worker.stage} onChange={e => handleStageChange(e.target.value)}>
                {STAGES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <div style={styles.progressBar}>
                <div style={{ ...styles.progressFill, width: `${progress}%` }} />
              </div>
              <div style={styles.progressText}>{completedTasks}/{totalTasks} tasks completed</div>
            </div>

            {/* Visa Info */}
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Visa Information</h3>
              {[
                { label: 'Visa Type', value: worker.visaType },
                { label: 'Visa Expiry', value: worker.visaExpiry ? new Date(worker.visaExpiry).toLocaleDateString() : null },
                { label: 'Phone', value: worker.phone },
              ].map(item => item.value && (
                <div key={item.label} style={styles.infoRow}>
                  <span style={styles.infoLabel}>{item.label}</span>
                  <span style={styles.infoValue}>{item.value}</span>
                </div>
              ))}
            </div>

            {/* AI Insight */}
            <div style={{ ...styles.card, background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: '#fff' }}>
              <h3 style={{ ...styles.cardTitle, color: '#fff' }}>🤖 AI Insight</h3>
              <p style={{ fontSize: 13, opacity: 0.85, marginBottom: 16 }}>Get AI recommendations for this worker</p>
              <button style={styles.aiButton} onClick={handleGetInsight} disabled={aiLoading}>
                {aiLoading ? 'Analysing...' : 'Get AI Insight'}
              </button>
              {aiInsight && <div style={styles.aiResult}>{aiInsight}</div>}
            </div>
          </div>

          {/* Right Column */}
          <div style={styles.rightCol}>
            {/* Tasks */}
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Tasks</h3>
              <form onSubmit={handleAddTask} style={styles.addTaskRow}>
                <input style={styles.taskInput} value={newTask} onChange={e => setNewTask(e.target.value)} placeholder="Add a new task..." />
                <button type="submit" style={styles.addTaskButton}>Add</button>
              </form>
              <div style={styles.taskList}>
                {worker.tasks?.map((task: any) => (
                  <div key={task.id} style={styles.taskItem} onClick={() => handleToggleTask(task.id)}>
                    <div style={{ ...styles.checkbox, ...(task.completed ? styles.checkboxDone : {}) }}>
                      {task.completed && '✓'}
                    </div>
                    <span style={{ ...styles.taskTitle, ...(task.completed ? styles.taskDone : {}) }}>{task.title}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Documents */}
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Documents</h3>
              <div style={styles.docList}>
                {worker.documents?.map((doc: any) => (
                  <div key={doc.id} style={styles.docItem}>
                    <span style={styles.docName}>📄 {doc.name}</span>
                    <select style={styles.docSelect} value={doc.status} onChange={e => handleDocStatus(doc.id, e.target.value)}>
                      <option value="Pending">Pending</option>
                      <option value="Submitted">Submitted</option>
                      <option value="Verified">Verified</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>

            {/* Notes */}
            {worker.notes && (
              <div style={styles.card}>
                <h3 style={styles.cardTitle}>Notes</h3>
                <p style={styles.notes}>{worker.notes}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: { padding: '32px', maxWidth: 1200, margin: '0 auto' },
  header: { marginBottom: 32 },
  backButton: { background: 'none', border: 'none', color: '#667eea', fontSize: 14, fontWeight: 600, marginBottom: 20, padding: 0 },
  headerInfo: { display: 'flex', alignItems: 'center', gap: 20 },
  bigAvatar: { width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, fontWeight: 700 },
  workerName: { fontSize: 28, fontWeight: 700, marginBottom: 4 },
  workerMeta: { color: '#718096', fontSize: 14 },
  grid: { display: 'grid', gridTemplateColumns: '340px 1fr', gap: 24 },
  leftCol: { display: 'flex', flexDirection: 'column', gap: 20 },
  rightCol: { display: 'flex', flexDirection: 'column', gap: 20 },
  card: { background: '#fff', borderRadius: 16, padding: 24, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' },
  cardTitle: { fontSize: 16, fontWeight: 700, marginBottom: 16, color: '#2d3748' },
  stageBadge: { display: 'inline-block', padding: '6px 14px', borderRadius: 20, fontSize: 13, fontWeight: 600, border: '1px solid', marginBottom: 16 },
  stageSelect: { width: '100%', padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 13, marginBottom: 16 },
  progressBar: { height: 8, background: '#f0f0f0', borderRadius: 4, overflow: 'hidden', marginBottom: 8 },
  progressFill: { height: '100%', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', borderRadius: 4, transition: 'width 0.3s' },
  progressText: { fontSize: 12, color: '#718096' },
  infoRow: { display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f0f0f0' },
  infoLabel: { fontSize: 13, color: '#718096' },
  infoValue: { fontSize: 13, fontWeight: 600, color: '#2d3748' },
  aiButton: { width: '100%', padding: '10px', background: 'rgba(255,255,255,0.2)', color: '#fff', border: '1px solid rgba(255,255,255,0.3)', borderRadius: 8, fontSize: 14, fontWeight: 600 },
  aiResult: { marginTop: 16, background: 'rgba(255,255,255,0.15)', borderRadius: 8, padding: 14, fontSize: 13, lineHeight: 1.7, whiteSpace: 'pre-wrap' },
  addTaskRow: { display: 'flex', gap: 10, marginBottom: 16 },
  taskInput: { flex: 1, padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 13 },
  addTaskButton: { padding: '8px 16px', background: '#667eea', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600 },
  taskList: { display: 'flex', flexDirection: 'column', gap: 8 },
  taskItem: { display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', background: '#f7f8fa', borderRadius: 8, cursor: 'pointer' },
  checkbox: { width: 20, height: 20, borderRadius: 6, border: '2px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, flexShrink: 0 },
  checkboxDone: { background: '#38a169', borderColor: '#38a169', color: '#fff' },
  taskTitle: { fontSize: 13, color: '#2d3748' },
  taskDone: { textDecoration: 'line-through', color: '#a0aec0' },
  docList: { display: 'flex', flexDirection: 'column', gap: 10 },
  docItem: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: '#f7f8fa', borderRadius: 8 },
  docName: { fontSize: 13, color: '#2d3748' },
  docSelect: { padding: '4px 8px', border: '1px solid #e2e8f0', borderRadius: 6, fontSize: 12 },
  notes: { fontSize: 14, color: '#718096', lineHeight: 1.7 },
};
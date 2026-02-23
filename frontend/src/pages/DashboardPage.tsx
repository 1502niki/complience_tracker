import { useState } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import { useNavigate } from 'react-router-dom';
import { GET_WORKERS, CREATE_WORKER, DELETE_WORKER, UPDATE_WORKER_STAGE, ASK_AI } from '../graphql/queries';
import Navbar from '../components/Navbar';

const STAGES = [
  'Documents Requested',
  'Documents Submitted',
  'Right-to-Work Verified',
  'Sponsorship Applied',
  'Visa Approved',
  'Onboarded',
];

const STAGE_COLORS: Record<string, string> = {
  'Documents Requested': '#e53e3e',
  'Documents Submitted': '#dd6b20',
  'Right-to-Work Verified': '#d69e2e',
  'Sponsorship Applied': '#3182ce',
  'Visa Approved': '#805ad5',
  'Onboarded': '#38a169',
};

export default function DashboardPage() {
  const navigate = useNavigate();
  const [showAddWorker, setShowAddWorker] = useState(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', nationality: '', jobTitle: '', visaType: '', visaExpiry: '', notes: '' });

  const { data, loading, refetch } = useQuery<{ workers: any[] }>(GET_WORKERS);
  const [createWorker, { loading: creating }] = useMutation(CREATE_WORKER);
  const [deleteWorker] = useMutation(DELETE_WORKER);
  const [updateStage] = useMutation(UPDATE_WORKER_STAGE);
  const { refetch: askAIQuery } = useQuery(ASK_AI, { variables: { question: '' }, skip: true });

  const handleAddWorker = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    try {
      await createWorker({ variables: form });
      setShowAddWorker(false);
      setForm({ name: '', email: '', phone: '', nationality: '', jobTitle: '', visaType: '', visaExpiry: '', notes: '' });
      refetch();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this worker?')) return;
    await deleteWorker({ variables: { id } });
    refetch();
  };

  const handleStageChange = async (id: string, stage: string) => {
    await updateStage({ variables: { id, stage } });
    refetch();
  };

  const handleAskAI = async () => {
  if (!aiQuestion.trim()) return;
  setAiLoading(true);
  try {
    const result = await askAIQuery({ question: aiQuestion });
    const data = result.data as { askAI: { message: string } };
    setAiResponse(data.askAI.message);
  } catch (err: any) {
    setAiResponse('Error: ' + err.message);
  }
  setAiLoading(false);
};

  const workers = data?.workers || [];
  console.log('workers', workers);
  const stats = {
    total: workers.length,
    onboarded: workers.filter((w: any) => w.stage === 'Onboarded').length,
    inProgress: workers.filter((w: any) => w.stage !== 'Onboarded').length,
    visaExpiringSoon: workers.filter((w: any) => {
      if (!w.visaExpiry) return false;
      const days = (new Date(w.visaExpiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      return days < 60 && days > 0;
    }).length,
  };

  console.log('stats', stats);

  return (
    <div style={{ minHeight: '100vh', background: '#f7f8fa' }}>
      <Navbar />
      <div style={styles.container}>

        {/* Stats */}
        <div style={styles.statsGrid}>
          {[
            { label: 'Total Workers', value: stats.total, color: '#667eea' },
            { label: 'Onboarded', value: stats.onboarded, color: '#38a169' },
            { label: 'In Progress', value: stats.inProgress, color: '#dd6b20' },
            { label: 'Visa Expiring Soon', value: stats.visaExpiringSoon, color: '#e53e3e' },
          ].map(stat => (
            <div key={stat.label} style={styles.statCard}>
              <div style={{ ...styles.statValue, color: stat.color }}>{stat.value}</div>
              <div style={styles.statLabel}>{stat.label}</div>
            </div>
          ))}
        </div>

        {/* AI Assistant */}
        <div style={styles.aiCard}>
          <h2 style={styles.aiTitle}>🤖 AI Compliance Assistant</h2>
          <p style={styles.aiSubtitle}>Ask anything about your workforce</p>
          <div style={styles.aiInputRow}>
            <input
              style={styles.aiInput}
              value={aiQuestion}
              onChange={e => setAiQuestion(e.target.value)}
              placeholder="e.g. Which workers have visa expirations in the next 60 days?"
              onKeyDown={e => e.key === 'Enter' && handleAskAI()}
            />
            <button style={styles.aiButton} onClick={handleAskAI} disabled={aiLoading}>
              {aiLoading ? '...' : 'Ask'}
            </button>
          </div>
          {aiResponse && <div style={styles.aiResponse}>{aiResponse}</div>}
        </div>

        {/* Workers Header */}
        <div style={styles.workersHeader}>
          <h2 style={styles.sectionTitle}>Workers Pipeline</h2>
          <button style={styles.addButton} onClick={() => setShowAddWorker(true)}>+ Add Worker</button>
        </div>

        {/* Add Worker Modal */}
        {showAddWorker && (
          <div style={styles.modalOverlay}>
            <div style={styles.modal}>
              <h2 style={styles.modalTitle}>Add New Worker</h2>
              <form onSubmit={handleAddWorker}>
                <div style={styles.formGrid}>
                  {[
                    { name: 'name', label: 'Full Name *', type: 'text', required: true },
                    { name: 'email', label: 'Email', type: 'email', required: false },
                    { name: 'phone', label: 'Phone', type: 'text', required: false },
                    { name: 'nationality', label: 'Nationality', type: 'text', required: false },
                    { name: 'jobTitle', label: 'Job Title', type: 'text', required: false },
                    { name: 'visaType', label: 'Visa Type', type: 'text', required: false },
                    { name: 'visaExpiry', label: 'Visa Expiry', type: 'date', required: false },
                  ].map(field => (
                    <div key={field.name} style={styles.formField}>
                      <label style={styles.formLabel}>{field.label}</label>
                      <input
                        style={styles.formInput}
                        type={field.type}
                        required={field.required}
                        value={form[field.name as keyof typeof form]}
                        onChange={e => setForm(prev => ({ ...prev, [field.name]: e.target.value }))}
                      />
                    </div>
                  ))}
                </div>
                <div style={styles.formField}>
                  <label style={styles.formLabel}>Notes</label>
                  <textarea style={{ ...styles.formInput, height: 80 }} value={form.notes} onChange={e => setForm(prev => ({ ...prev, notes: e.target.value }))} />
                </div>
                <div style={styles.modalButtons}>
                  <button type="button" style={styles.cancelButton} onClick={() => setShowAddWorker(false)}>Cancel</button>
                  <button type="submit" style={styles.submitButton} disabled={creating}>{creating ? 'Adding...' : 'Add Worker'}</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Kanban Board */}
        {loading ? (
          <div style={styles.loading}>Loading workers...</div>
        ) : (
          <div style={styles.kanban}>
            {STAGES.map(stage => (
              <div key={stage} style={styles.column}>
                <div style={styles.columnHeader}>
                  <div style={{ ...styles.stageDot, background: STAGE_COLORS[stage] }} />
                  <span style={styles.columnTitle}>{stage}</span>
                  <span style={styles.columnCount}>{workers.filter((w: any) => w.stage === stage).length}</span>
                </div>
                <div style={styles.columnCards}>
                  {workers.filter((w: any) => w.stage === stage).map((worker: any) => (
                    <div key={worker.id} style={styles.workerCard}>
                      <div style={styles.cardTop}>
                        <div style={styles.avatar}>{worker.name.charAt(0)}</div>
                        <div style={styles.cardInfo}>
                          <div style={styles.workerName}>{worker.name}</div>
                          <div style={styles.workerRole}>{worker.jobTitle || 'No role set'}</div>
                        </div>
                      </div>
                      {worker.visaExpiry && (
                        <div style={styles.visaTag}>
                          🛂 Visa: {new Date(worker.visaExpiry).toLocaleDateString()}
                        </div>
                      )}
                      <div style={styles.taskProgress}>
                        ✓ {worker.tasks?.filter((t: any) => t.completed).length}/{worker.tasks?.length} tasks
                      </div>
                      <select
                        style={styles.stageSelect}
                        value={worker.stage}
                        onChange={e => handleStageChange(worker.id, e.target.value)}
                      >
                        {STAGES.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <div style={styles.cardActions}>
                        <button style={styles.viewButton} onClick={() => navigate(`/worker/${worker.id}`)}>View Details</button>
                        <button style={styles.deleteButton} onClick={() => handleDelete(worker.id)}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: { padding: '32px', maxWidth: 1600, margin: '0 auto' },
  statsGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 },
  statCard: { background: '#fff', borderRadius: 12, padding: '20px 24px', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' },
  statValue: { fontSize: 36, fontWeight: 700, marginBottom: 4 },
  statLabel: { fontSize: 13, color: '#718096' },
  aiCard: { background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', borderRadius: 16, padding: '24px 28px', marginBottom: 32, color: '#fff' },
  aiTitle: { fontSize: 18, fontWeight: 700, marginBottom: 4 },
  aiSubtitle: { fontSize: 13, opacity: 0.8, marginBottom: 16 },
  aiInputRow: { display: 'flex', gap: 12 },
  aiInput: { flex: 1, padding: '12px 16px', borderRadius: 10, border: 'none', fontSize: 14, outline: 'none' },
  aiButton: { padding: '12px 24px', background: 'rgba(255,255,255,0.2)', color: '#fff', border: '1px solid rgba(255,255,255,0.3)', borderRadius: 10, fontSize: 14, fontWeight: 600 },
  aiResponse: { marginTop: 16, background: 'rgba(255,255,255,0.15)', borderRadius: 10, padding: '16px', fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-wrap' },
  workersHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  sectionTitle: { fontSize: 20, fontWeight: 700 },
  addButton: { padding: '10px 20px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: '#fff', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600 },
  kanban: { display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 16, overflowX: 'auto' },
  column: { background: '#fff', borderRadius: 12, padding: 16, minWidth: 220, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' },
  columnHeader: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid #f0f0f0' },
  stageDot: { width: 10, height: 10, borderRadius: '50%' },
  columnTitle: { fontSize: 12, fontWeight: 700, flex: 1, color: '#2d3748' },
  columnCount: { background: '#f0f0f0', borderRadius: 20, padding: '2px 8px', fontSize: 11, fontWeight: 700, color: '#718096' },
  columnCards: { display: 'flex', flexDirection: 'column', gap: 12 },
  workerCard: { background: '#f7f8fa', borderRadius: 10, padding: 14, border: '1px solid #e2e8f0' },
  cardTop: { display: 'flex', gap: 10, marginBottom: 10, alignItems: 'center' },
  avatar: { width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 16, flexShrink: 0 },
  cardInfo: { flex: 1, minWidth: 0 },
  workerName: { fontSize: 13, fontWeight: 700, color: '#2d3748', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  workerRole: { fontSize: 11, color: '#718096' },
  visaTag: { fontSize: 11, color: '#744210', background: '#fefcbf', borderRadius: 6, padding: '3px 8px', marginBottom: 8, display: 'inline-block' },
  taskProgress: { fontSize: 11, color: '#718096', marginBottom: 10 },
  stageSelect: { width: '100%', padding: '6px 8px', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: 11, marginBottom: 10, background: '#fff' },
  cardActions: { display: 'flex', gap: 6 },
  viewButton: { flex: 1, padding: '6px', background: '#667eea', color: '#fff', border: 'none', borderRadius: 6, fontSize: 11, fontWeight: 600 },
  deleteButton: { padding: '6px 10px', background: '#fff', color: '#e53e3e', border: '1px solid #fed7d7', borderRadius: 6, fontSize: 11 },
  loading: { textAlign: 'center', padding: 60, color: '#718096' },
  modalOverlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  modal: { background: '#fff', borderRadius: 16, padding: 32, width: '100%', maxWidth: 600, maxHeight: '90vh', overflowY: 'auto' },
  modalTitle: { fontSize: 20, fontWeight: 700, marginBottom: 24 },
  formGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 },
  formField: { marginBottom: 16 },
  formLabel: { display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6, color: '#2d3748' },
  formInput: { width: '100%', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 14, outline: 'none', resize: 'vertical' as const },
  modalButtons: { display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 8 },
  cancelButton: { padding: '10px 20px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 14, color: '#718096' },
  submitButton: { padding: '10px 24px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: '#fff', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600 },
};
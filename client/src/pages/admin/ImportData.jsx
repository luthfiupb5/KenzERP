import { useState, useRef } from 'react';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { Upload, Download, CheckCircle, AlertCircle, FileSpreadsheet, ArrowRight, RotateCcw, Users, PiggyBank, Landmark, TrendingDown, Wallet } from 'lucide-react';
import { formatINR, formatDate } from '../../utils/format';

const STEPS = ['Prepare', 'Preview', 'Done'];

export default function ImportData() {
  const [step, setStep] = useState(0); // 0 = prepare, 1 = preview, 2 = done
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [previewData, setPreviewData] = useState(null); // { valid, summary, counts, errors, data }
  const [result, setResult] = useState(null);
  const fileRef = useRef();

  // ── Download template ────────────────────────────────────────────────────
  const downloadTemplate = async () => {
    try {
      const res = await api.get('/import/template', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'kenz_import_template.xlsx';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Template downloaded!');
    } catch {
      toast.error('Failed to download template');
    }
  };

  // ── File select ──────────────────────────────────────────────────────────
  const handleFileChange = (f) => {
    if (!f) return;
    if (!f.name.match(/\.(xlsx|xls)$/i)) {
      toast.error('Please select an .xlsx or .xls file');
      return;
    }
    setFile(f);
    setPreviewData(null);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    handleFileChange(f);
  };

  // ── Preview ──────────────────────────────────────────────────────────────
  const handlePreview = async () => {
    if (!file) return toast.error('Please select a file first');
    setPreviewing(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/import/preview', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPreviewData(res.data);
      setStep(1);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to parse file');
    } finally {
      setPreviewing(false);
    }
  };

  // ── Confirm ──────────────────────────────────────────────────────────────
  const handleConfirm = async () => {
    if (!previewData?.data) return;
    setConfirming(true);
    try {
      const res = await api.post('/import/confirm', previewData.data);
      setResult(res.data.imported);
      setStep(2);
      toast.success('Import completed successfully!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Import failed');
    } finally {
      setConfirming(false);
    }
  };

  const reset = () => {
    setStep(0);
    setFile(null);
    setPreviewData(null);
    setResult(null);
  };

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <>
      <div className="page-header">
        <div className="page-header-inner">
          <div>
            <h1 className="page-title">Import Data</h1>
            <p className="page-subtitle">Bulk import members & records from Excel</p>
          </div>
        </div>
      </div>

      <div className="page-body">
        {/* Stepper */}
        <div className="card mb-24" style={{ padding: '20px 28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
            {STEPS.map((s, i) => (
              <div key={s} style={{ display: 'flex', alignItems: 'center', flex: i < STEPS.length - 1 ? 1 : 'none' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: '50%',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: 700, fontSize: 14,
                    background: step > i ? 'var(--color-success)' : step === i ? 'var(--color-primary)' : 'rgba(255,255,255,0.08)',
                    color: step >= i ? '#fff' : 'var(--color-text-3)',
                    transition: 'all 0.3s',
                  }}>
                    {step > i ? '✓' : i + 1}
                  </div>
                  <span style={{
                    fontWeight: step === i ? 700 : 400,
                    color: step === i ? 'var(--color-text-1)' : step > i ? 'var(--color-success)' : 'var(--color-text-3)',
                    fontSize: 14,
                  }}>{s}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <div style={{
                    flex: 1, height: 2, margin: '0 16px',
                    background: step > i ? 'var(--color-success)' : 'rgba(255,255,255,0.08)',
                    transition: 'background 0.3s',
                  }} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* ── STEP 0: Prepare ── */}
        {step === 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            {/* Instructions */}
            <div className="card" style={{ padding: 28 }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>📋 How to Import</h2>
              <ol style={{ paddingLeft: 20, lineHeight: 2, color: 'var(--color-text-2)', fontSize: 14 }}>
                <li>Download the Excel template below</li>
                <li>Fill in the <strong>Members</strong> sheet — names auto-appear in all other sheets</li>
                <li>Fill in the <strong>Deposits</strong> sheet (one amount per month column)</li>
                <li>Fill in the <strong>Withdrawals</strong> sheet the same way (if any)</li>
                <li>Optionally fill the <strong>Loans</strong> sheet for outstanding loans</li>
                <li>The <strong>Balance</strong> sheet is automatic — do not edit it</li>
                <li>Upload the file, review the preview, then confirm</li>
              </ol>

              <div style={{
                marginTop: 20, padding: '14px 16px',
                background: 'rgba(0,200,150,0.08)',
                border: '1px solid rgba(0,200,150,0.2)',
                borderRadius: 10, fontSize: 13,
                color: 'var(--color-text-2)',
              }}>
                <strong style={{ color: 'var(--color-success)' }}>💡 Tip:</strong> Add a name in the Members sheet and it instantly appears in Deposits, Withdrawals, and Balance sheets automatically via Excel formulas.
              </div>

              <button
                id="btn-download-template"
                className="btn btn-primary"
                style={{ marginTop: 20, width: '100%', gap: 8 }}
                onClick={downloadTemplate}
              >
                <Download size={16} /> Download Excel Template
              </button>
            </div>

            {/* Upload */}
            <div className="card" style={{ padding: 28 }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>📤 Upload Your File</h2>

              {/* Drop zone */}
              <div
                onDragOver={e => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                onClick={() => fileRef.current?.click()}
                style={{
                  border: `2px dashed ${dragging ? 'var(--color-primary)' : file ? 'var(--color-success)' : 'rgba(255,255,255,0.15)'}`,
                  borderRadius: 14, padding: '36px 20px',
                  textAlign: 'center', cursor: 'pointer',
                  background: dragging ? 'rgba(99,102,241,0.06)' : file ? 'rgba(0,200,150,0.06)' : 'transparent',
                  transition: 'all 0.2s',
                }}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,.xls"
                  style={{ display: 'none' }}
                  onChange={e => handleFileChange(e.target.files[0])}
                />
                {file ? (
                  <>
                    <FileSpreadsheet size={40} color="var(--color-success)" style={{ margin: '0 auto 12px' }} />
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>{file.name}</div>
                    <div style={{ fontSize: 13, color: 'var(--color-text-3)' }}>
                      {(file.size / 1024).toFixed(1)} KB — click to change
                    </div>
                  </>
                ) : (
                  <>
                    <Upload size={40} color="var(--color-text-3)" style={{ margin: '0 auto 12px' }} />
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>Drag & drop your Excel file here</div>
                    <div style={{ fontSize: 13, color: 'var(--color-text-3)' }}>or click to browse · .xlsx / .xls</div>
                  </>
                )}
              </div>

              <button
                id="btn-preview-import"
                className="btn btn-primary"
                style={{ marginTop: 20, width: '100%', gap: 8 }}
                onClick={handlePreview}
                disabled={!file || previewing}
              >
                {previewing ? (
                  <><div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> Parsing…</>
                ) : (
                  <><ArrowRight size={16} /> Preview Import</>
                )}
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 1: Preview ── */}
        {step === 1 && previewData && (
          <div>
            {/* Stats row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
              {[
                { label: 'Members',     value: previewData.counts.members,     icon: Users,         color: 'var(--color-primary)' },
                { label: 'Deposits',    value: previewData.counts.deposits,    icon: PiggyBank,     color: 'var(--color-success)' },
                { label: 'Withdrawals', value: previewData.counts.withdrawals, icon: TrendingDown,  color: 'var(--color-danger)'  },
                { label: 'Loans',       value: previewData.counts.loans,       icon: Landmark,      color: 'var(--color-warning)' },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="card" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: 10,
                    background: `${color}1a`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0,
                  }}>
                    <Icon size={18} color={color} />
                  </div>
                  <div>
                    <div style={{ fontSize: 24, fontWeight: 800 }}>{value}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-3)' }}>{label}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Errors */}
            {previewData.errors.length > 0 && (
              <div className="card mb-20" style={{ padding: 20, border: '1px solid rgba(255,71,87,0.3)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <AlertCircle size={18} color="var(--color-danger)" />
                  <span style={{ fontWeight: 700, color: 'var(--color-danger)' }}>
                    {previewData.errors.length} error(s) found — fix these in your Excel file and re-upload
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {previewData.errors.map((e, i) => (
                    <div key={i} style={{
                      background: 'rgba(255,71,87,0.07)', borderRadius: 8,
                      padding: '10px 14px', fontSize: 13,
                    }}>
                      <strong>Row {e.row} {e.name || e.member ? `— ${e.name || e.member}` : ''}:</strong>{' '}
                      {e.errors.join(', ')}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Member summary table */}
            {previewData.summary.length > 0 && (
              <div className="card mb-20" style={{ padding: 0 }}>
                <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                  <span style={{ fontWeight: 700 }}>Member Summary Preview</span>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Name</th>
                        <th>Join Date</th>
                        <th>Status</th>
                        <th>Deposits</th>
                        <th>Total Deposited</th>
                        <th>Withdrawals</th>
                        <th>Total Withdrawn</th>
                        <th>Net Balance</th>
                        <th>Loans</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewData.summary.map((m, i) => (
                        <tr key={i}>
                          <td style={{ color: 'var(--color-text-3)' }}>{i + 1}</td>
                          <td><strong>{m.name}</strong></td>
                          <td>{formatDate(m.join_date)}</td>
                          <td>
                            <span className={`badge badge-${m.status === 'active' ? 'success' : 'neutral'}`}>
                              {m.status}
                            </span>
                          </td>
                          <td style={{ color: 'var(--color-text-3)' }}>{m.deposits_count}</td>
                          <td><strong className="text-success">{formatINR(m.total_deposited)}</strong></td>
                          <td style={{ color: 'var(--color-text-3)' }}>{m.withdrawals_count || '—'}</td>
                          <td>{m.total_withdrawn > 0 ? <span className="text-danger">−{formatINR(m.total_withdrawn)}</span> : <span className="text-muted">—</span>}</td>
                          <td><strong style={{ color: m.net_balance >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>{formatINR(m.net_balance)}</strong></td>
                          <td>{m.loans_count || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Action buttons */}
            <div style={{ display: 'flex', gap: 12 }}>
              <button className="btn btn-ghost" style={{ gap: 8 }} onClick={reset}>
                <RotateCcw size={15} /> Start Over
              </button>
              <button
                id="btn-confirm-import"
                className="btn btn-primary"
                style={{ flex: 1, gap: 8 }}
                onClick={handleConfirm}
                disabled={confirming || !previewData.valid}
                title={!previewData.valid ? 'Fix all errors before importing' : ''}
              >
                {confirming ? (
                  <><div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> Importing…</>
                ) : (
                  <><CheckCircle size={16} /> Confirm & Import {previewData.counts.members} Members</>
                )}
              </button>
            </div>
            {!previewData.valid && (
              <p style={{ textAlign: 'center', color: 'var(--color-danger)', fontSize: 13, marginTop: 10 }}>
                ⚠️ Fix all errors before you can confirm the import.
              </p>
            )}
          </div>
        )}

        {/* ── STEP 2: Done ── */}
        {step === 2 && result && (
          <div className="card" style={{ padding: 48, textAlign: 'center', maxWidth: 560, margin: '0 auto' }}>
            <div style={{
              width: 72, height: 72, borderRadius: '50%',
              background: 'rgba(0,200,150,0.15)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 24px',
            }}>
              <CheckCircle size={36} color="var(--color-success)" />
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>Import Successful! 🎉</h2>
            <p style={{ color: 'var(--color-text-3)', marginBottom: 32 }}>
              All records have been loaded into the database.
            </p>

            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 12, marginBottom: 32,
            }}>
              {[
                { label: 'Members',     value: result.members,     color: 'var(--color-primary)' },
                { label: 'Deposits',    value: result.deposits,    color: 'var(--color-success)' },
                { label: 'Withdrawals', value: result.withdrawals, color: 'var(--color-danger)'  },
                { label: 'Loans',       value: result.loans,       color: 'var(--color-warning)' },
              ].map(({ label, value, color }) => (
                <div key={label} style={{
                  background: 'rgba(255,255,255,0.04)', borderRadius: 12, padding: '16px 12px',
                }}>
                  <div style={{ fontSize: 30, fontWeight: 800, color }}>{value}</div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-3)', marginTop: 4 }}>{label}</div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button className="btn btn-ghost" style={{ gap: 8 }} onClick={reset}>
                <Upload size={15} /> Import Another File
              </button>
              <a href="/admin/members" className="btn btn-primary" style={{ gap: 8, textDecoration: 'none' }}>
                <Users size={15} /> View Members
              </a>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

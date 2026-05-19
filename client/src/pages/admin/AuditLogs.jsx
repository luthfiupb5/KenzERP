import { useState, useEffect } from 'react';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { History, Search } from 'lucide-react';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    try {
      const res = await api.get('/logs');
      setLogs(res.data);
    } catch (err) {
      toast.error('Failed to fetch history logs');
    } finally {
      setLoading(false);
    }
  };

  const filteredLogs = logs.filter((log) =>
    log.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.action.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <>
      <div className="page-header">
        <div className="page-header-inner">
          <div>
            <h1 className="page-title">History Logs</h1>
            <div className="page-subtitle">System-wide audit trail for crucial actions</div>
          </div>
          <div className="search-wrap" style={{ width: 280 }}>
            <Search className="search-icon" size={16} />
            <input
              type="text"
              className="form-control search-input"
              placeholder="Search logs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="page-body">
        <div className="card" style={{ padding: 0 }}>
          {loading ? (
            <div className="loading-screen" style={{ minHeight: 300 }}>
              <div className="spinner" />
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '220px' }}>Date & Time</th>
                    <th style={{ width: '180px' }}>Action Type</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={3}>
                        <div className="empty-state">
                          <History size={48} className="empty-icon" style={{ opacity: 0.5, marginBottom: 16 }} />
                          <div className="empty-title">No logs found</div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => {
                      const dateObj = new Date(log.created_at);
                      const formattedTime = dateObj.toLocaleString('en-IN', {
                        day: '2-digit', month: 'short', year: 'numeric',
                        hour: '2-digit', minute: '2-digit', hour12: true
                      });

                      let actionBadge = 'neutral';
                      if (log.action.includes('ADDED') || log.action.includes('CREATE')) actionBadge = 'success';
                      if (log.action.includes('EDITED') || log.action.includes('UPDATE')) actionBadge = 'warning';
                      if (log.action.includes('DELETED')) actionBadge = 'danger';

                      return (
                        <tr key={log.id}>
                          <td className="text-muted text-sm">{formattedTime}</td>
                          <td>
                            <span className={`badge badge-${actionBadge}`}>{log.action.replace(/_/g, ' ')}</span>
                          </td>
                          <td style={{ color: 'var(--color-text)' }}>{log.description}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

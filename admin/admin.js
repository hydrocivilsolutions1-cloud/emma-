function requireAdmin() {
  const client = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  client.auth.getUser().then(({ data: { user } }) => {
    if (!user) {
      window.location.href = '../auth.html';
      return;
    }
    client.from('users').select('role').eq('id', user.id).single().then(({ data: userData }) => {
      if (userData?.role !== 'admin') {
        document.body.innerHTML = '<h1 style="text-align:center;margin-top:50vh;">Access Denied</h1>';
        return;
      }
    });
  });
}

function initAdmin() {
  initSupabase();
  setupAdminSidebar();
}

function setupAdminSidebar() {
  const currentPath = window.location.pathname;
  const navLinks = document.querySelectorAll('.navbar-link');
  navLinks.forEach(link => {
    if (link.getAttribute('href') && currentPath.includes(link.getAttribute('href'))) {
      link.classList.add('active');
    }
  });
}

async function loadAdminStats() {
  const client = initSupabase();
  const [users, books, orders] = await Promise.all([
    client.from('users').select('id', { count: 'exact' }),
    client.from('books').select('id', { count: 'exact' }).eq('status', 'approved'),
    client.from('orders').select('id', { count: 'exact' }).eq('status', 'completed')
  ]);

  const { data: revenue } = await client.from('orders').select('total_amount').eq('status', 'completed');
  const totalRevenue = revenue?.reduce((sum, o) => sum + (o.total_amount || 0), 0) || 0;

  document.getElementById('totalUsers').textContent = users.count || 0;
  document.getElementById('totalBooks').textContent = books.count || 0;
  document.getElementById('totalOrders').textContent = orders.count || 0;
  document.getElementById('totalRevenue').textContent = 'MK ' + totalRevenue.toLocaleString();
}

async function loadRecentOrders() {
  const client = initSupabase();
  const { data: orders } = await client.from('orders').select('*').order('created_at', { ascending: false }).limit(10);

  const tbody = document.getElementById('recentOrders');
  if (!tbody) return;

  if (!orders || orders.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:2rem;">No orders</td></tr>';
    return;
  }

  let html = '';
  orders.forEach(order => {
    html += `
      <tr style="border-bottom:1px solid var(--border-sky);">
        <td style="padding:0.75rem;">${order.id.substring(0, 8)}</td>
        <td style="padding:0.75rem;">${new Date(order.created_at).toLocaleDateString()}</td>
        <td style="padding:0.75rem;">MK ${order.total_amount}</td>
        <td style="padding:0.75rem;"><span style="background:${order.status === 'completed' ? '#dcfce7' : '#fef3c7'};padding:4px 12px;border-radius:50px;font-size:0.875rem;">${order.status}</span></td>
      </tr>
    `;
  });
  tbody.innerHTML = html;
}

document.addEventListener('DOMContentLoaded', () => {
  requireAdmin();
  initAdmin();
  loadAdminStats();
  loadRecentOrders();
});
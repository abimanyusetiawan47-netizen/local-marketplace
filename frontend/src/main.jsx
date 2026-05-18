import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ShoppingCart, User, LogOut, Search, PackageCheck, Store, Plus, Minus, Trash2 } from 'lucide-react';
import { api, clearAuth, getUser, setAuth } from './api';
import './style.css';

const formatCurrency = (value) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);

function App() {
  const [page, setPage] = useState('home');
  const [user, setUser] = useState(getUser());
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState({ items: [], total: 0 });
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const categories = useMemo(() => ['All', ...Array.from(new Set(products.map((p) => p.category)))], [products]);

  async function loadProducts() {
    const query = new URLSearchParams();
    if (search) query.set('q', search);
    if (category !== 'All') query.set('category', category);
    const data = await api(`/api/products?${query.toString()}`);
    setProducts(data.products);
  }

  async function loadCart() {
    if (!user) return;
    const data = await api('/api/cart');
    setCart(data);
  }

  async function loadOrders() {
    if (!user) return;
    const data = await api('/api/orders');
    setOrders(data.orders);
  }

  useEffect(() => { loadProducts().catch(showError); }, [search, category]);
  useEffect(() => { loadCart().catch(() => {}); loadOrders().catch(() => {}); }, [user]);

  function showError(err) {
    setMessage(err.message || 'Something went wrong');
    setTimeout(() => setMessage(''), 3500);
  }

  function showSuccess(text) {
    setMessage(text);
    setTimeout(() => setMessage(''), 2500);
  }

  async function addToCart(productId) {
    if (!user) { setPage('login'); return; }
    try {
      await api('/api/cart', { method: 'POST', body: JSON.stringify({ productId, quantity: 1 }) });
      await loadCart();
      showSuccess('Product added to cart.');
    } catch (err) { showError(err); }
  }

  async function updateQty(productId, quantity) {
    try {
      await api(`/api/cart/${productId}`, { method: 'PATCH', body: JSON.stringify({ quantity }) });
      await loadCart();
    } catch (err) { showError(err); }
  }

  async function removeItem(productId) {
    try {
      await api(`/api/cart/${productId}`, { method: 'DELETE' });
      await loadCart();
    } catch (err) { showError(err); }
  }

  function logout() {
    clearAuth();
    setUser(null);
    setCart({ items: [], total: 0 });
    setOrders([]);
    setPage('home');
  }

  async function handleAuth(e, mode) {
    e.preventDefault();
    setLoading(true);
    const form = new FormData(e.currentTarget);
    try {
      const path = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload = mode === 'login'
        ? { email: form.get('email'), password: form.get('password') }
        : { name: form.get('name'), email: form.get('email'), password: form.get('password') };
      const data = await api(path, { method: 'POST', body: JSON.stringify(payload) });
      setAuth(data.token, data.user);
      setUser(data.user);
      setPage('home');
      showSuccess(mode === 'login' ? 'Login success.' : 'Registration success.');
    } catch (err) { showError(err); }
    finally { setLoading(false); }
  }

  async function checkout(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      await api('/api/orders', { method: 'POST', body: JSON.stringify({ address: form.get('address'), phone: form.get('phone') }) });
      await loadCart();
      await loadOrders();
      setPage('orders');
      showSuccess('Order created successfully.');
    } catch (err) { showError(err); }
  }

  return (
    <div className="app">
      <header className="navbar">
        <button className="brand" onClick={() => setPage('home')}><Store size={26} /> LocalMarket</button>
        <nav>
          <button onClick={() => setPage('home')}>Products</button>
          <button onClick={() => user ? setPage('cart') : setPage('login')}><ShoppingCart size={18} /> Cart <span>{cart.items.length}</span></button>
          <button onClick={() => user ? setPage('orders') : setPage('login')}><PackageCheck size={18} /> Orders</button>
          {user ? <button onClick={logout}><LogOut size={18} /> Logout</button> : <button onClick={() => setPage('login')}><User size={18} /> Login</button>}
        </nav>
      </header>

      {message && <div className="toast">{message}</div>}

      <main>
        {page === 'home' && (
          <>
            <section className="hero">
              <div>
                <p className="eyebrow">Simple local marketplace</p>
                <h1>Buy daily products easily from a clean local web app.</h1>
                <p>Frontend React + Backend Express. Includes login, product images, cart, and checkout.</p>
              </div>
              <div className="hero-card">
                <h3>{user ? `Welcome, ${user.name}` : 'Welcome Guest'}</h3>
                <p>{products.length} products available</p>
              </div>
            </section>

            <section className="toolbar">
              <div className="searchbox"><Search size={18} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product..." /></div>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((c) => <option key={c}>{c}</option>)}</select>
            </section>

            <section className="grid">
              {products.map((product) => <ProductCard key={product.id} product={product} onAdd={addToCart} />)}
            </section>
          </>
        )}

        {page === 'login' && <AuthPage onAuth={handleAuth} loading={loading} />}

        {page === 'cart' && (
          <section className="panel">
            <h2>Your Cart</h2>
            {cart.items.length === 0 ? <p className="muted">Your cart is empty.</p> : <>
              {cart.items.map((item) => <div className="cart-item" key={item.productId}>
                <img src={item.product.image} alt={item.product.name} />
                <div><strong>{item.product.name}</strong><p>{formatCurrency(item.product.price)}</p></div>
                <div className="qty">
                  <button onClick={() => updateQty(item.productId, Math.max(1, item.quantity - 1))}><Minus size={14} /></button>
                  <span>{item.quantity}</span>
                  <button onClick={() => updateQty(item.productId, item.quantity + 1)}><Plus size={14} /></button>
                </div>
                <strong>{formatCurrency(item.subtotal)}</strong>
                <button className="danger" onClick={() => removeItem(item.productId)}><Trash2 size={16} /></button>
              </div>)}
              <div className="total"><span>Total</span><strong>{formatCurrency(cart.total)}</strong></div>
              <CheckoutForm onSubmit={checkout} />
            </>}
          </section>
        )}

        {page === 'orders' && (
          <section className="panel">
            <h2>Order History</h2>
            {orders.length === 0 ? <p className="muted">No orders yet.</p> : orders.map((order) => <div className="order" key={order.id}>
              <div><strong>Order #{order.id.slice(0, 8)}</strong><span>{new Date(order.createdAt).toLocaleString()}</span></div>
              <p>Status: <b>{order.status}</b> | Total: <b>{formatCurrency(order.total)}</b></p>
              <ul>{order.items.map((item) => <li key={item.productId}>{item.name} × {item.quantity} = {formatCurrency(item.subtotal)}</li>)}</ul>
            </div>)}
          </section>
        )}
      </main>
    </div>
  );
}

function ProductCard({ product, onAdd }) {
  return <article className="card">
    <img src={product.image} alt={product.name} />
    <div className="card-body">
      <span className="badge">{product.category}</span>
      <h3>{product.name}</h3>
      <p>{product.description}</p>
      <div className="card-footer"><strong>{formatCurrency(product.price)}</strong><small>Stock: {product.stock}</small></div>
      <button className="primary" onClick={() => onAdd(product.id)}>Add to Cart</button>
    </div>
  </article>;
}

function AuthPage({ onAuth, loading }) {
  const [mode, setMode] = useState('login');
  return <section className="auth panel">
    <div className="tabs"><button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Login</button><button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Register</button></div>
    <form onSubmit={(e) => onAuth(e, mode)}>
      <h2>{mode === 'login' ? 'Login Account' : 'Create Account'}</h2>
      {mode === 'register' && <label>Name<input name="name" placeholder="Your name" required /></label>}
      <label>Email<input name="email" type="email" placeholder="you@email.com" required /></label>
      <label>Password<input name="password" type="password" placeholder="Minimum 6 characters" required minLength="6" /></label>
      <button className="primary" disabled={loading}>{loading ? 'Processing...' : mode === 'login' ? 'Login' : 'Register'}</button>
    </form>
  </section>;
}

function CheckoutForm({ onSubmit }) {
  return <form className="checkout" onSubmit={onSubmit}>
    <h3>Checkout</h3>
    <label>Phone Number<input name="phone" placeholder="08xxxxxxxx" required /></label>
    <label>Delivery Address<textarea name="address" placeholder="Full delivery address" required /></label>
    <button className="primary">Create Order</button>
  </form>;
}

createRoot(document.getElementById('root')).render(<App />);

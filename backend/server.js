require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { readDb, writeDb } = require('./storage');
const authMiddleware = require('./auth');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'local_secret';

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json());
app.use(morgan('dev'));

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role || 'customer' };
}

app.get('/', (req, res) => {
  res.json({ message: 'Local Marketplace API is running' });
});

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters.' });
  }

  const db = readDb();
  const existing = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (existing) return res.status(409).json({ message: 'Email already registered.' });

  const passwordHash = await bcrypt.hash(password, 10);
  const user = { id: uuidv4(), name, email, passwordHash, role: 'customer', cart: [] };
  db.users.push(user);
  writeDb(db);

  const token = jwt.sign(publicUser(user), JWT_SECRET, { expiresIn: '1d' });
  res.status(201).json({ token, user: publicUser(user) });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' });

  const db = readDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (!user) return res.status(401).json({ message: 'Invalid email or password.' });

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) return res.status(401).json({ message: 'Invalid email or password.' });

  const token = jwt.sign(publicUser(user), JWT_SECRET, { expiresIn: '1d' });
  res.json({ token, user: publicUser(user) });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const db = readDb();
  const user = db.users.find((u) => u.id === req.user.id);
  if (!user) return res.status(404).json({ message: 'User not found.' });
  res.json({ user: publicUser(user) });
});

app.get('/api/products', (req, res) => {
  const { q, category } = req.query;
  const db = readDb();
  let products = db.products;

  if (q) {
    const keyword = q.toLowerCase();
    products = products.filter((p) =>
      p.name.toLowerCase().includes(keyword) ||
      p.description.toLowerCase().includes(keyword) ||
      p.category.toLowerCase().includes(keyword)
    );
  }
  if (category && category !== 'All') {
    products = products.filter((p) => p.category === category);
  }
  res.json({ products });
});

app.get('/api/products/:id', (req, res) => {
  const db = readDb();
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found.' });
  res.json({ product });
});

app.get('/api/cart', authMiddleware, (req, res) => {
  const db = readDb();
  const user = db.users.find((u) => u.id === req.user.id);
  const items = (user.cart || []).map((item) => {
    const product = db.products.find((p) => p.id === item.productId);
    return product ? { ...item, product, subtotal: product.price * item.quantity } : null;
  }).filter(Boolean);
  const total = items.reduce((sum, item) => sum + item.subtotal, 0);
  res.json({ items, total });
});

app.post('/api/cart', authMiddleware, (req, res) => {
  const { productId, quantity = 1 } = req.body;
  const db = readDb();
  const user = db.users.find((u) => u.id === req.user.id);
  const product = db.products.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ message: 'Product not found.' });
  if (quantity < 1) return res.status(400).json({ message: 'Quantity must be at least 1.' });

  user.cart = user.cart || [];
  const existing = user.cart.find((item) => item.productId === productId);
  if (existing) existing.quantity += quantity;
  else user.cart.push({ productId, quantity });
  writeDb(db);
  res.status(201).json({ message: 'Product added to cart.' });
});

app.patch('/api/cart/:productId', authMiddleware, (req, res) => {
  const { quantity } = req.body;
  if (quantity < 1) return res.status(400).json({ message: 'Quantity must be at least 1.' });
  const db = readDb();
  const user = db.users.find((u) => u.id === req.user.id);
  const item = (user.cart || []).find((cartItem) => cartItem.productId === req.params.productId);
  if (!item) return res.status(404).json({ message: 'Cart item not found.' });
  item.quantity = quantity;
  writeDb(db);
  res.json({ message: 'Cart updated.' });
});

app.delete('/api/cart/:productId', authMiddleware, (req, res) => {
  const db = readDb();
  const user = db.users.find((u) => u.id === req.user.id);
  user.cart = (user.cart || []).filter((item) => item.productId !== req.params.productId);
  writeDb(db);
  res.json({ message: 'Item removed from cart.' });
});

app.post('/api/orders', authMiddleware, (req, res) => {
  const { address, phone } = req.body;
  if (!address || !phone) return res.status(400).json({ message: 'Address and phone are required.' });

  const db = readDb();
  const user = db.users.find((u) => u.id === req.user.id);
  const cart = user.cart || [];
  if (cart.length === 0) return res.status(400).json({ message: 'Cart is empty.' });

  const items = cart.map((item) => {
    const product = db.products.find((p) => p.id === item.productId);
    return { productId: product.id, name: product.name, price: product.price, quantity: item.quantity, subtotal: product.price * item.quantity };
  });
  const total = items.reduce((sum, item) => sum + item.subtotal, 0);
  const order = { id: uuidv4(), userId: user.id, items, total, address, phone, status: 'Pending', createdAt: new Date().toISOString() };
  db.orders.push(order);
  user.cart = [];
  writeDb(db);
  res.status(201).json({ order });
});

app.get('/api/orders', authMiddleware, (req, res) => {
  const db = readDb();
  const orders = db.orders.filter((order) => order.userId === req.user.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ orders });
});

app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));

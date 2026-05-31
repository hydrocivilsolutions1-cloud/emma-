-- Create users table
CREATE TABLE IF NOT EXISTS public.users (
  id UUID REFERENCES auth.users,
  email TEXT,
  full_name TEXT,
  avatar_url TEXT,
  role TEXT DEFAULT 'buyer' CHECK (role IN ('buyer', 'seller', 'admin')),
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'banned')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create seller_profiles table
CREATE TABLE IF NOT EXISTS public.seller_profiles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.users,
  bio TEXT,
  whatsapp TEXT,
  total_sales INTEGER DEFAULT 0,
  total_earned NUMERIC DEFAULT 0,
  commission_rate INTEGER DEFAULT 10,
  verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create categories table
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  icon TEXT,
  visible BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create books table
CREATE TABLE IF NOT EXISTS public.books (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  seller_id UUID REFERENCES public.users,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  isbn TEXT,
  category_id UUID REFERENCES public.categories,
  format TEXT CHECK (format IN ('digital', 'physical', 'both')) DEFAULT 'digital',
  price NUMERIC NOT NULL,
  description TEXT,
  cover_url TEXT,
  pdf_url TEXT,
  preview_url TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'suspended')),
  featured BOOLEAN DEFAULT FALSE,
  bestseller BOOLEAN DEFAULT FALSE,
  total_sales INTEGER DEFAULT 0,
  average_rating NUMERIC DEFAULT 0,
  review_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create orders table
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  buyer_id UUID REFERENCES public.users,
  total_amount NUMERIC NOT NULL,
  platform_fee NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'refunded')),
  payment_reference TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create order_items table
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID REFERENCES public.orders,
  book_id UUID REFERENCES public.books,
  seller_id UUID REFERENCES public.users,
  price NUMERIC NOT NULL,
  commission_amount NUMERIC DEFAULT 0,
  format TEXT CHECK (format IN ('digital', 'physical', 'both')) DEFAULT 'digital'
);

-- Create reviews table
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  book_id UUID REFERENCES public.books,
  user_id UUID REFERENCES public.users,
  rating INTEGER CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create wishlists table
CREATE TABLE IF NOT EXISTS public.wishlists (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES public.users,
  book_id UUID REFERENCES public.books,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create donations table
CREATE TABLE IF NOT EXISTS public.donations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  donor_name TEXT,
  amount NUMERIC NOT NULL,
  message TEXT,
  anonymous BOOLEAN DEFAULT FALSE,
  payment_reference TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create withdrawals table
CREATE TABLE IF NOT EXISTS public.withdrawals (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  seller_id UUID REFERENCES public.users,
  amount NUMERIC NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid')),
  requested_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  processed_at TIMESTAMP WITH TIME ZONE
);

-- Create transactions table
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reference TEXT NOT NULL,
  type TEXT CHECK (type IN ('purchase', 'donation')) NOT NULL,
  amount NUMERIC NOT NULL,
  commission NUMERIC DEFAULT 0,
  user_id UUID REFERENCES public.users,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create settings table
CREATE TABLE IF NOT EXISTS public.settings (
  id UUID DEFAULT '1' PRIMARY KEY,
  commission_percent INTEGER DEFAULT 10,
  auto_approve_books BOOLEAN DEFAULT FALSE,
  seller_registration_open BOOLEAN DEFAULT TRUE,
  donations_enabled BOOLEAN DEFAULT TRUE,
  featured_slots INTEGER DEFAULT 6,
  maintenance_mode BOOLEAN DEFAULT FALSE,
  admin_whatsapp TEXT DEFAULT '+265887942211',
  paychangu_key TEXT DEFAULT 'pub-live-Bw2q0aHRVXfhpyLcbQkivbI0tmouqbiJ',
  platform_name TEXT DEFAULT 'BookHive',
  platform_tagline TEXT
);

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- RLS Policies for users
CREATE POLICY "Users can read own row" ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own row" ON public.users FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Admin can read all users" ON public.users FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY "Admin can update all users" ON public.users FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- RLS Policies for seller_profiles
CREATE POLICY "Public can read all seller profiles" ON public.seller_profiles FOR SELECT USING (TRUE);
CREATE POLICY "Sellers can insert own profile" ON public.seller_profiles FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'seller')
);
CREATE POLICY "Sellers can update own profile" ON public.seller_profiles FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "Admin can update all seller profiles" ON public.seller_profiles FOR UPDATE;

-- RLS Policies for categories
CREATE POLICY "Public can read visible categories" ON public.categories FOR SELECT USING (visible = TRUE);
CREATE POLICY "Admin can manage all categories" ON public.categories FOR ALL USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- RLS Policies for books
CREATE POLICY "Public can read approved books" ON public.books FOR SELECT USING (status = 'approved');
CREATE POLICY "Sellers can insert own books" ON public.books FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'seller')
);
CREATE POLICY "Sellers can update own books" ON public.books FOR UPDATE USING (seller_id = auth.uid());
CREATE POLICY "Admin can read all books" ON public.books FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);
CREATE POLICY "Admin can update all books" ON public.books FOR UPDATE;

-- RLS Policies for orders
CREATE POLICY "Buyers can read own orders" ON public.orders FOR SELECT USING (buyer_id = auth.uid());
CREATE POLICY "Users can insert orders" ON public.orders FOR INSERT WITH CHECK (auth.uid() = buyer_id);
CREATE POLICY "Admin can read all orders" ON public.orders FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- RLS Policies for order_items
CREATE POLICY "Buyers can read own order items" ON public.order_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.orders WHERE id = order_id AND buyer_id = auth.uid())
);
CREATE POLICY "Sellers can read items for their books" ON public.order_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.books WHERE id = book_id AND seller_id = auth.uid())
);
CREATE POLICY "Admin can read all order items" ON public.order_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- RLS Policies for reviews
CREATE POLICY "Public can read all reviews" ON public.reviews FOR SELECT USING (TRUE);
CREATE POLICY "Authenticated users can insert reviews" ON public.reviews FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admin can delete any review" ON public.reviews FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- RLS Policies for wishlists
CREATE POLICY "Users can read own wishlists" ON public.wishlists FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Users can insert own wishlists" ON public.wishlists FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can delete own wishlists" ON public.wishlists FOR DELETE USING (user_id = auth.uid());

-- RLS Policies for donations
CREATE POLICY "Public can insert donations" ON public.donations FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "Admin can read all donations" ON public.donations FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- RLS Policies for withdrawals
CREATE POLICY "Sellers can read own withdrawals" ON public.withdrawals FOR SELECT USING (seller_id = auth.uid());
CREATE POLICY "Sellers can insert withdrawals" ON public.withdrawals FOR INSERT WITH CHECK (seller_id = auth.uid());
CREATE POLICY "Admin can read and update all withdrawals" ON public.withdrawals FOR ALL USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- RLS Policies for transactions
CREATE POLICY "Users can read own transactions" ON public.transactions FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Users can insert transactions" ON public.transactions FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admin can read all transactions" ON public.transactions FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- RLS Policies for settings
CREATE POLICY "Public can read settings" ON public.settings FOR SELECT USING (TRUE);
CREATE POLICY "Admin can update settings" ON public.settings FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin')
);

-- Trigger function to create user profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger on auth.users
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Insert default settings
INSERT INTO public.settings (id, commission_percent, auto_approve_books, seller_registration_open, donations_enabled, featured_slots, maintenance_mode, admin_whatsapp, paychangu_key, platform_name, platform_tagline)
VALUES ('1', 10, FALSE, TRUE, TRUE, 6, FALSE, '+265887942211', 'pub-live-Bw2q0aHRVXfhpyLcbQkivbI0tmouqbiJ', 'BookHive', 'Where books find their homes')
ON CONFLICT (id) DO NOTHING;
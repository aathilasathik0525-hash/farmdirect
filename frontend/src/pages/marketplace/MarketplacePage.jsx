import React, { useState, useEffect } from 'react';
import { getProductsApi, getCategoriesApi } from '../../api/endpoints';
import { ProductCard } from '../../components/ProductCard';
import {
  Search,
  Filter,
  SlidersHorizontal,
  Sparkles,
  MapPin,
  RefreshCw,
  Store,
} from 'lucide-react';

export const MarketplacePage = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [organicOnly, setOrganicOnly] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const fetchCatalog = async () => {
    try {
      setLoading(true);
      const params = {};
      if (selectedCategory) params.category = selectedCategory;
      if (search) params.search = search;
      if (organicOnly) params.organic = 'true';
      if (selectedLocation) params.location = selectedLocation;

      const [prodRes, catRes] = await Promise.all([
        getProductsApi(params),
        getCategoriesApi(),
      ]);

      if (prodRes?.data) {
        let list = prodRes.data;
        if (sortBy === 'price_asc') {
          list.sort((a, b) => a.farmerPrice - b.farmerPrice);
        } else if (sortBy === 'price_desc') {
          list.sort((a, b) => b.farmerPrice - a.farmerPrice);
        }
        setProducts(list);
      }
      if (catRes?.data) setCategories(catRes.data);
    } catch (err) {
      console.error('Failed to load marketplace products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCatalog();
  }, [selectedCategory, organicOnly, selectedLocation, sortBy]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchCatalog();
  };

  return (
    <div style={{ backgroundColor: '#f8fafc', minHeight: '90vh', padding: '2rem 0 4rem 0' }}>
      <div className="container">
        {/* Marketplace Header */}
        <div
          style={{
            background: 'linear-gradient(135deg, #14532d 0%, #15803d 100%)',
            color: '#ffffff',
            borderRadius: 'var(--radius-xl)',
            padding: '2.5rem 2rem',
            marginBottom: '2rem',
            boxShadow: 'var(--shadow-md)',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div style={{ maxWidth: '700px' }}>
            <span
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                padding: '0.3rem 0.75rem',
                borderRadius: '9999px',
                fontSize: '0.75rem',
                fontWeight: 700,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                display: 'inline-block',
                marginBottom: '0.75rem',
              }}
            >
              Direct-from-Farm Produce
            </span>
            <h1 style={{ fontSize: '2.2rem', color: '#ffffff', marginBottom: '0.5rem' }}>
              Agricultural Marketplace
            </h1>
            <p style={{ color: '#dcfce7', fontSize: '1.05rem', lineHeight: '1.5' }}>
              Buy directly from verified farmers across Tamil Nadu at farmer-set prices with 100%
              cost transparency.
            </p>
          </div>
        </div>

        {/* Search & Category Filter Row */}
        <div
          className="card"
          style={{
            padding: '1.25rem',
            marginBottom: '2rem',
            borderRadius: 'var(--radius-lg)',
          }}
        >
          {/* Search bar */}
          <form
            onSubmit={handleSearchSubmit}
            style={{
              display: 'flex',
              gap: '0.75rem',
              marginBottom: '1.25rem',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ position: 'relative', flex: 1, minWidth: '240px' }}>
              <input
                type="text"
                placeholder="Search country tomatoes, shallots, ponni rice, turmeric..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input-field"
                style={{ paddingLeft: '2.5rem' }}
              />
              <Search
                size={18}
                color="var(--slate-400)"
                style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }}
              />
            </div>

            <button type="submit" className="btn btn-primary">
              <Search size={16} /> Search Produce
            </button>
          </form>

          {/* Category Filter Pills */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              overflowX: 'auto',
              paddingBottom: '0.25rem',
              flexWrap: 'wrap',
            }}
          >
            <button
              onClick={() => setSelectedCategory('')}
              style={{
                padding: '0.45rem 0.9rem',
                borderRadius: '9999px',
                fontSize: '0.85rem',
                fontWeight: 600,
                border: '1px solid var(--slate-300)',
                background: selectedCategory === '' ? 'var(--primary-700)' : '#ffffff',
                color: selectedCategory === '' ? '#ffffff' : 'var(--slate-700)',
                cursor: 'pointer',
              }}
            >
              All Categories
            </button>

            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.slug)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.45rem 0.9rem',
                  borderRadius: '9999px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  border: '1px solid var(--slate-300)',
                  background: selectedCategory === cat.slug ? 'var(--primary-700)' : '#ffffff',
                  color: selectedCategory === cat.slug ? '#ffffff' : 'var(--slate-700)',
                  cursor: 'pointer',
                }}
              >
                <span>{cat.icon}</span>
                <span>{cat.name}</span>
              </button>
            ))}
          </div>

          {/* Secondary Filters: Location & Organic & Sorting */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: '1rem',
              paddingTop: '0.75rem',
              borderTop: '1px solid var(--slate-200)',
              flexWrap: 'wrap',
              gap: '0.75rem',
              fontSize: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={organicOnly}
                  onChange={(e) => setOrganicOnly(e.target.checked)}
                />
                <span>🌿 Organic Certified Only</span>
              </label>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <MapPin size={15} color="var(--slate-500)" />
                <select
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  style={{
                    padding: '0.3rem 0.6rem',
                    borderRadius: '6px',
                    border: '1px solid var(--slate-300)',
                    fontSize: '0.85rem',
                  }}
                >
                  <option value="">All Regions</option>
                  <option value="Trichy">Trichy Hub</option>
                  <option value="Madurai">Madurai Hub</option>
                  <option value="Thanjavur">Thanjavur Granary</option>
                  <option value="Salem">Salem Orchards</option>
                  <option value="Coimbatore">Coimbatore</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ color: 'var(--slate-500)' }}>Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{
                  padding: '0.3rem 0.6rem',
                  borderRadius: '6px',
                  border: '1px solid var(--slate-300)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                }}
              >
                <option value="newest">Fresh Harvest Date</option>
                <option value="price_asc">Farmer Price (Low to High)</option>
                <option value="price_desc">Farmer Price (High to Low)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '4rem 0', color: 'var(--slate-500)' }}>
            <RefreshCw size={32} className="animate-spin" style={{ margin: '0 auto 1rem auto' }} />
            <div>Loading verified farm-gate produce...</div>
          </div>
        ) : products.length === 0 ? (
          <div
            className="card"
            style={{ textAlign: 'center', padding: '3.5rem 1.5rem', color: 'var(--slate-600)' }}
          >
            <Store size={40} color="var(--slate-400)" style={{ margin: '0 auto 0.75rem auto' }} />
            <h3 style={{ fontSize: '1.2rem', color: 'var(--slate-800)', marginBottom: '0.5rem' }}>
              No products found matching filters
            </h3>
            <p style={{ fontSize: '0.9rem', marginBottom: '1.25rem' }}>
              Try clearing filters or search term to see all available harvest batches.
            </p>
            <button
              onClick={() => {
                setSearch('');
                setSelectedCategory('');
                setOrganicOnly(false);
                setSelectedLocation('');
              }}
              className="btn btn-secondary"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid-3">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

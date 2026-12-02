import Head from 'next/head';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { supabase } from '../lib/supabase';

const colorHex = {
  preto: '#171717',
  branco: '#F5F5F2',
  rosa: '#E9BFCB',
  'off white': '#E9E3D7',
  vermelho: '#A52A35',
  azul: '#202F65',
  verde: '#607D65',
  cinza: '#999999',
};

function getColorDetails(color) {
  if (typeof color === 'object' && color !== null) {
    const name = String(color.name || color.label || color.hex || 'Cor');
    const hex =
      typeof color.hex === 'string' && color.hex.trim()
        ? color.hex
        : colorHex[name.toLowerCase()] || '#D8D8D8';

    return { name, hex };
  }

  const name = String(color || 'Cor');

  return {
    name,
    hex: colorHex[name.toLowerCase()] || '#D8D8D8',
  };
}

export default function Produto() {
  const router = useRouter();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!router.isReady) return;

    let cancelled = false;

    async function loadProduct() {
      setLoading(true);
      setError('');
      setProduct(null);
      setSelectedSize('');
      setSelectedColor('');
      setMessage('');

      const id = Array.isArray(router.query.id)
        ? router.query.id[0]
        : router.query.id;

      if (!id || !Number.isFinite(Number(id))) {
        setError('Produto não encontrado.');
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('id', Number(id))
        .eq('active', true)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        console.error('Erro ao buscar produto:', error);
        setError('Não foi possível carregar este produto.');
        setLoading(false);
        return;
      }

      if (!data) {
        setError('Produto não encontrado.');
        setLoading(false);
        return;
      }

      setProduct(data);
      setLoading(false);
    }

    loadProduct();

    return () => {
      cancelled = true;
    };
  }, [router.isReady, router.query.id]);

  function addToCart() {
    if (!selectedSize || !selectedColor) {
      setMessage('Selecione uma cor e um tamanho.');
      return;
    }

    try {
      const savedCart = localStorage.getItem('toocurty-cart');
      const cart = savedCart ? JSON.parse(savedCart) : [];

      if (!Array.isArray(cart)) {
        throw new Error('Carrinho inválido');
      }

      const existingProduct = cart.find(
        (item) =>
          item.id === product.id &&
          item.size === selectedSize &&
          item.color === selectedColor
      );

      if (existingProduct) {
        existingProduct.quantity += 1;
      } else {
        cart.push({
          id: product.id,
          product_id: product.id,
          name: product.name,
          price: Number(product.price),
          image: product.image_url,
          size: selectedSize,
          color: selectedColor,
          quantity: 1,
        });
      }

      localStorage.setItem('toocurty-cart', JSON.stringify(cart));

      setMessage('Produto adicionado ao carrinho!');
    } catch (error) {
      console.error('Erro ao adicionar ao carrinho:', error);
      setMessage('Não foi possível adicionar. Tente novamente.');
    }
  }

  const formatPrice = (price) =>
    Number(price).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });

  const category = product?.category
    ? product.category.replace('-', ' ').toUpperCase()
    : '';

  if (!router.isReady || loading) {
    return (
      <main className="status-page">
        <p>CARREGANDO PRODUTO...</p>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="not-found">
        <h1>{error || 'PRODUTO NÃO ENCONTRADO'}</h1>
        <a href="/">VOLTAR À LOJA</a>
      </main>
    );
  }

  const colors = Array.isArray(product.colors)
    ? product.colors.map(getColorDetails)
    : [];

  const sizes = Array.isArray(product.sizes) ? product.sizes : [];

  return (
    <>
      <Head>
        <title>{product.name} — TOOCURTY</title>
        <meta name="description" content={`${product.name} — TOOCURTY`} />
      </Head>

      <main className="product-page">
        <header>
          <a href="/">TOOCURTY</a>
          <a href="/carrinho">BAG</a>
        </header>

        <div className="product-container">
          <div className="product-photo">
            {product.image_url ? (
              <img src={product.image_url} alt={product.name} />
            ) : (
              <div className="no-image">IMAGE COMING SOON</div>
            )}
          </div>

          <div className="product-details">
            <span className="category">{category}</span>

            <h1>{product.name}</h1>

            <p className="description">
              {product.description || 'A new essential.'}
            </p>

            <strong className="price">{formatPrice(product.price)}</strong>

            <div className="option">
              <h3>COR: {selectedColor || 'SELECIONE'}</h3>

              <div className="colors">
                {colors.map((color, index) => (
                  <button
                    key={`${color.name}-${index}`}
                    type="button"
                    className={selectedColor === color.name ? 'selected' : ''}
                    style={{ backgroundColor: color.hex }}
                    onClick={() => {
                      setSelectedColor(color.name);
                      setMessage('');
                    }}
                    aria-label={color.name}
                    aria-pressed={selectedColor === color.name}
                    title={color.name}
                  />
                ))}
              </div>
            </div>

            <div className="option">
              <h3>TAMANHO: {selectedSize || 'SELECIONE'}</h3>

              <div className="sizes">
                {sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    className={selectedSize === size ? 'selected' : ''}
                    onClick={() => {
                      setSelectedSize(size);
                      setMessage('');
                    }}
                    aria-pressed={selectedSize === size}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <button type="button" className="add-button" onClick={addToCart}>
              ADICIONAR AO CARRINHO
            </button>

            {message && (
              <p className="message" role="status">
                {message}
              </p>
            )}
          </div>
        </div>

        <footer>TOOCURTY — MADE TO BE DIFFERENT.</footer>
      </main>

      <style jsx global>{`
        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          background: #f8f7f2;
          color: #202f65;
          font-family: Arial, Helvetica, sans-serif;
        }

        a {
          color: inherit;
          text-decoration: none;
        }

        .product-page header {
          height: 85px;
          padding: 0 7%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid #e9e7df;
          font-size: 12px;
          letter-spacing: 2px;
          font-weight: bold;
        }

        .product-container {
          max-width: 1150px;
          margin: 70px auto;
          padding: 0 30px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 70px;
        }

        .product-photo {
          background: #eeece4;
          min-height: 550px;
          overflow: hidden;
        }

        .product-photo img {
          width: 100%;
          height: 100%;
          min-height: 550px;
          object-fit: cover;
          display: block;
        }

        .no-image {
          min-height: 550px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 10px;
          letter-spacing: 2px;
        }

        .product-details {
          padding-top: 35px;
        }

        .category {
          font-size: 10px;
          letter-spacing: 2px;
          color: #888;
        }

        .product-details h1 {
          font-size: 32px;
          letter-spacing: 1px;
          margin: 18px 0;
        }

        .description {
          font-family: Georgia, serif;
          font-style: italic;
          color: #888;
        }

        .price {
          display: block;
          margin: 28px 0 40px;
          font-size: 17px;
        }

        .option {
          margin-bottom: 35px;
        }

        .option h3 {
          font-size: 10px;
          letter-spacing: 1.5px;
          margin-bottom: 17px;
        }

        .colors,
        .sizes {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
        }

        .colors button {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          border: 2px solid #ddd;
          cursor: pointer;
        }

        .colors button.selected {
          outline: 2px solid #202f65;
          outline-offset: 3px;
        }

        .sizes button {
          width: 48px;
          height: 45px;
          background: transparent;
          border: 1px solid #ddd;
          color: #202f65;
          cursor: pointer;
          transition: .2s;
        }

        .sizes button:hover {
          border-color: #202f65;
        }

        .sizes button.selected {
          background: #202f65;
          color: white;
          border-color: #202f65;
        }

        .add-button {
          width: 100%;
          padding: 19px;
          background: #202f65;
          color: white;
          border: none;
          font-size: 10px;
          letter-spacing: 2px;
          cursor: pointer;
          transition: .2s;
        }

        .add-button:hover {
          background: #354a8b;
        }

        .message {
          font-size: 12px;
          margin-top: 18px;
        }

        .product-page footer {
          text-align: center;
          padding: 35px;
          font-size: 9px;
          letter-spacing: 2px;
        }

        .not-found,
        .status-page {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          gap: 20px;
          color: #202f65;
          font-family: Arial, Helvetica, sans-serif;
        }

        .not-found h1,
        .status-page p {
          font-size: 14px;
          letter-spacing: 1px;
        }

        .not-found a {
          font-size: 11px;
          letter-spacing: 2px;
        }

        @media (max-width: 700px) {
          .product-container {
            grid-template-columns: 1fr;
            gap: 25px;
            margin: 30px auto;
            padding: 0 18px;
          }

          .product-photo {
            min-height: 400px;
            height: 450px;
          }

          .product-photo img {
            min-height: 450px;
          }

          .no-image {
            min-height: 450px;
          }

          .product-details {
            padding-top: 10px;
          }
        }
      `}</style>
    </>
  );
}

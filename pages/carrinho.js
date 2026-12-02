import Head from 'next/head';
import { useEffect, useState } from 'react';

export default function Carrinho() {
  const [cart, setCart] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const savedCart = localStorage.getItem('toocurty-cart');
      if (savedCart) {
        setCart(JSON.parse(savedCart));
      }
    } catch (error) {
      console.error('Erro ao carregar carrinho:', error);
    }

    setLoaded(true);
  }, []);

  function saveCart(updatedCart) {
    setCart(updatedCart);
    localStorage.setItem('toocurty-cart', JSON.stringify(updatedCart));
  }

  function changeQuantity(id, size, color, amount) {
    const updatedCart = cart.map((item) => {
      if (item.id === id && item.size === size && item.color === color) {
        return {
          ...item,
          quantity: Math.max(1, item.quantity + amount),
        };
      }

      return item;
    });

    saveCart(updatedCart);
  }

  function removeItem(id, size, color) {
    const updatedCart = cart.filter(
      (item) => !(item.id === id && item.size === size && item.color === color)
    );

    saveCart(updatedCart);
  }

  const subtotal = cart.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  const formatPrice = (price) =>
    price.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });

  if (!loaded) {
    return <div className="loading">LOADING...</div>;
  }

  return (
    <>
      <Head>
        <title>YOUR BAG — TOOCURTY</title>
        <meta name="description" content="Seu carrinho TOOCURTY." />
      </Head>

      <main className="cart-page">
        <header className="cart-header">
          <a href="/" className="logo">
            TOOCURTY
          </a>
          <a href="/" className="continue-link">
            CONTINUE SHOPPING
          </a>
        </header>

        <section className="cart-content">
          <div className="cart-title">
            <span>YOUR SELECTION</span>
            <h1>
              YOUR BAG<span>.</span>
            </h1>
          </div>

          {cart.length === 0 ? (
            <div className="empty-cart">
              <p>YOUR BAG IS EMPTY.</p>
              <a href="/">DISCOVER THE COLLECTION</a>
            </div>
          ) : (
            <div className="cart-layout">
              <div className="cart-items">
                {cart.map((item) => (
                  <article
                    className="cart-item"
                    key={`${item.id}-${item.size}-${item.color}`}
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      className="item-image"
                    />

                    <div className="item-info">
                      <h2>{item.name}</h2>

                      <p>COLOR: {item.color}</p>
                      <p>SIZE: {item.size}</p>

                      <div className="quantity-control">
                        <button
                          onClick={() =>
                            changeQuantity(item.id, item.size, item.color, -1)
                          }
                          aria-label="Diminuir quantidade"
                        >
                          −
                        </button>

                        <span>{item.quantity}</span>

                        <button
                          onClick={() =>
                            changeQuantity(item.id, item.size, item.color, 1)
                          }
                          aria-label="Aumentar quantidade"
                        >
                          +
                        </button>
                      </div>

                      <button
                        className="remove-button"
                        onClick={() =>
                          removeItem(item.id, item.size, item.color)
                        }
                      >
                        REMOVE
                      </button>
                    </div>

                    <div className="item-price">
                      {formatPrice(item.price * item.quantity)}
                    </div>
                  </article>
                ))}
              </div>

              <aside className="order-summary">
                <span>ORDER SUMMARY</span>

                <div className="summary-line">
                  <p>SUBTOTAL</p>
                  <p>{formatPrice(subtotal)}</p>
                </div>

                <div className="summary-line">
                  <p>SHIPPING</p>
                  <p>CALCULATED AT CHECKOUT</p>
                </div>

                <div className="summary-total">
                  <p>TOTAL</p>
                  <strong>{formatPrice(subtotal)}</strong>
                </div>

                <button
                  className="checkout-button"
                  onClick={() => (window.location.href = '/checkout')}
                >
                  PROCEED TO CHECKOUT ↗
                </button>

                <p className="checkout-note">
                  SHIPPING AND PAYMENT WILL BE AVAILABLE SOON.
                </p>
              </aside>
            </div>
          )}
        </section>

        <footer className="cart-footer">TOOCURTY © 2026</footer>
      </main>

      <style jsx global>{`
        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          background: #f5f3ed;
          color: #202f65;
          font-family: Arial, Helvetica, sans-serif;
        }

        button,
        a {
          font: inherit;
        }

        .cart-page {
          min-height: 100vh;
          padding: 0 6%;
        }

        .cart-header {
          height: 90px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid rgba(32, 47, 101, 0.2);
        }

        .logo {
          color: #202f65;
          text-decoration: none;
          font-size: 23px;
          font-weight: 800;
          letter-spacing: -1.5px;
        }

        .continue-link {
          color: #202f65;
          font-size: 10px;
          letter-spacing: 1px;
          text-decoration: none;
        }

        .cart-content {
          max-width: 1200px;
          margin: 75px auto;
        }

        .cart-title span {
          font-size: 10px;
          letter-spacing: 2px;
        }

        .cart-title h1 {
          font-size: clamp(42px, 7vw, 76px);
          letter-spacing: -5px;
          margin: 12px 0 55px;
        }

        .cart-title h1 span {
          color: #9a273d;
          font-size: inherit;
        }

        .empty-cart {
          border-top: 1px solid rgba(32, 47, 101, 0.25);
          padding: 55px 0;
          text-align: center;
        }

        .empty-cart p {
          font-size: 13px;
          letter-spacing: 1px;
          margin-bottom: 25px;
        }

        .empty-cart a {
          display: inline-block;
          background: #202f65;
          color: #fff;
          padding: 16px 24px;
          font-size: 10px;
          letter-spacing: 1px;
          text-decoration: none;
        }

        .cart-layout {
          display: grid;
          grid-template-columns: 1.7fr 0.8fr;
          gap: 65px;
          align-items: start;
        }

        .cart-items {
          border-top: 1px solid rgba(32, 47, 101, 0.25);
        }

        .cart-item {
          display: grid;
          grid-template-columns: 125px 1fr auto;
          gap: 25px;
          padding: 25px 0;
          border-bottom: 1px solid rgba(32, 47, 101, 0.2);
        }

        .item-image {
          width: 125px;
          height: 155px;
          object-fit: cover;
          background: #e8e5dd;
        }

        .item-info h2 {
          font-size: 13px;
          margin: 5px 0 18px;
          letter-spacing: 0.5px;
        }

        .item-info p {
          font-size: 10px;
          letter-spacing: 0.5px;
          margin: 8px 0;
          opacity: 0.75;
        }

        .quantity-control {
          display: flex;
          align-items: center;
          gap: 17px;
          margin-top: 17px;
        }

        .quantity-control button {
          background: none;
          border: none;
          color: #202f65;
          font-size: 19px;
          cursor: pointer;
          padding: 0;
        }

        .quantity-control span {
          font-size: 12px;
        }

        .remove-button {
          background: none;
          border: none;
          color: #9a273d;
          font-size: 9px;
          letter-spacing: 1px;
          text-decoration: underline;
          cursor: pointer;
          padding: 0;
          margin-top: 15px;
        }

        .item-price {
          font-size: 12px;
          padding-top: 7px;
          white-space: nowrap;
        }

        .order-summary {
          background: #eeece5;
          padding: 25px;
        }

        .order-summary > span {
          display: block;
          font-size: 11px;
          letter-spacing: 1.5px;
          margin-bottom: 25px;
        }

        .summary-line,
        .summary-total {
          display: flex;
          justify-content: space-between;
          gap: 15px;
          font-size: 10px;
          letter-spacing: 0.3px;
        }

        .summary-line p:last-child {
          text-align: right;
        }

        .summary-total {
          border-top: 1px solid rgba(32, 47, 101, 0.25);
          margin-top: 20px;
          padding-top: 20px;
          align-items: center;
        }

        .summary-total strong {
          font-size: 16px;
        }

        .checkout-button {
          width: 100%;
          margin-top: 28px;
          padding: 17px 10px;
          border: none;
          background: #202f65;
          color: white;
          font-size: 10px;
          letter-spacing: 1px;
          cursor: pointer;
          transition: .2s;
        }
        
        .checkout-button:hover {
          background: #354a8b;
        }
        
        .checkout-note {
          font-size: 9px;
          line-height: 1.6;
          text-align: center;
          opacity: 0.65;
          margin-top: 15px;
        }

        .cart-footer {
          border-top: 1px solid rgba(32, 47, 101, 0.2);
          padding: 25px 0;
          font-size: 9px;
          letter-spacing: 1px;
        }

        .loading {
          padding: 50px;
          color: #202f65;
        }

        @media (max-width: 750px) {
          .cart-page {
            padding: 0 5%;
          }

          .cart-content {
            margin: 50px auto;
          }

          .cart-title h1 {
            letter-spacing: -3px;
            margin-bottom: 35px;
          }

          .cart-layout {
            grid-template-columns: 1fr;
            gap: 35px;
          }

          .cart-item {
            grid-template-columns: 95px 1fr auto;
            gap: 13px;
          }

          .item-image {
            width: 95px;
            height: 125px;
          }

          .item-price {
            font-size: 10px;
          }

          .continue-link {
            font-size: 9px;
          }
        }
      `}</style>
    </>
  );
}

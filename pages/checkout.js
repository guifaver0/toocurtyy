import Head from 'next/head';
import { useEffect, useState } from 'react';

export default function Checkout() {
  const [cart, setCart] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [payment, setPayment] = useState('pix');
  const [shipping, setShipping] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState(null);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    cep: '',
    address: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: '',
    state: '',
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem('toocurty-cart');
      const parsed = saved ? JSON.parse(saved) : [];
      setCart(Array.isArray(parsed) ? parsed : []);
    } catch (error) {
      console.error('Erro ao carregar carrinho:', error);
      setCart([]);
    }

    setLoaded(true);
  }, []);

  const subtotal = cart.reduce(
    (total, item) => total + Number(item.price) * Number(item.quantity),
    0
  );

  const formatPrice = (value) =>
    Number(value).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });

  function updateField(event) {
    const { name, value } = event.target;
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function calculateShipping() {
    if (form.cep.replace(/\D/g, '').length !== 8) {
      alert('Informe um CEP válido.');
      return;
    }

    alert('O cálculo de frete será conectado em uma próxima etapa.');
  }

  async function finishOrder(event) {
    event.preventDefault();

    if (submitting) return;

    const required = [
      'name',
      'email',
      'phone',
      'cep',
      'address',
      'number',
      'neighborhood',
      'city',
      'state',
    ];

    if (required.some((field) => !form[field].trim())) {
      alert('Preencha todos os campos obrigatórios.');
      return;
    }

    if (cart.length === 0) {
      alert('Seu carrinho está vazio.');
      return;
    }

    setSubmitting(true);

    try {
      const items = cart.map((item) => ({
        product_id: Number(item.product_id ?? item.id),
        size: item.size,
        color: item.color,
        quantity: Number(item.quantity),
      }));

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customer: {
            name: form.name,
            email: form.email,
            phone: form.phone,
          },
          address: {
            cep: form.cep,
            street: form.address,
            number: form.number,
            complement: form.complement,
            neighborhood: form.neighborhood,
            city: form.city,
            state: form.state,
          },
          payment_method: payment === 'card' ? 'credit_card' : 'pix',
          items,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || 'Não foi possível registrar seu pedido.'
        );
      }

      localStorage.removeItem('toocurty-cart');
      setCart([]);
      setOrderResult(result);
    } catch (error) {
      console.error('Erro ao finalizar pedido:', error);
      alert(error.message || 'Erro ao registrar pedido.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!loaded) return <p>LOADING CHECKOUT...</p>;

  if (orderResult) {
    return (
      <>
        <Head>
          <title>ORDER RECEIVED — TOOCURTY</title>
        </Head>

        <main className="success">
          <span>TOOCURTY</span>
          <h1>ORDER RECEIVED.</h1>
          <p>Seu pedido foi registrado com sucesso.</p>
          <div className="details">
            <p>
              PEDIDO: <strong>#{orderResult.order_id}</strong>
            </p>
            <p>
              TOTAL DOS PRODUTOS:{' '}
              <strong>{formatPrice(orderResult.total)}</strong>
            </p>
            <p>
              PAGAMENTO: <strong>PENDENTE</strong>
            </p>
          </div>
          <p className="pending">
            O pagamento e o cálculo do frete ainda serão habilitados. Seu pedido
            ainda não está confirmado como pago.
          </p>
          <a href="/">RETURN TO STORE ↗</a>
        </main>

        <style jsx>{`
          .success {
            min-height: 100vh;
            padding: 40px 20px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
            color: #202f65;
            background: #f8f7f2;
          }

          .success > span {
            font-size: 18px;
            font-weight: bold;
            letter-spacing: 2px;
          }

          h1 {
            font-size: clamp(35px, 7vw, 65px);
            letter-spacing: -3px;
            margin: 45px 0 15px;
          }

          .details {
            width: 100%;
            max-width: 400px;
            margin: 25px 0;
            padding: 20px;
            background: #eeece5;
            text-align: left;
            font-size: 12px;
          }

          .pending {
            max-width: 400px;
            color: #777;
            font-size: 12px;
            line-height: 1.7;
          }

          a {
            margin-top: 30px;
            color: #202f65;
            font-size: 11px;
          }
        `}</style>
      </>
    );
  }

  if (cart.length === 0) {
    return (
      <main className="empty">
        <h1>YOUR BAG IS EMPTY.</h1>
        <a href="/">RETURN TO STORE</a>
        <style jsx>{`
          .empty {
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 20px;
            color: #202f65;
          }
        `}</style>
      </main>
    );
  }

  return (
    <>
      <Head>
        <title>CHECKOUT — TOOCURTY</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <main className="checkout">
        <header>
          <a href="/" className="logo">
            TOOCURTY
          </a>
          <span>SECURE CHECKOUT</span>
        </header>

        <h1>
          CHECKOUT<span>.</span>
        </h1>

        <form onSubmit={finishOrder}>
          <div className="layout">
            <div className="sections">
              <section>
                <span className="step">01 — CONTACT INFORMATION</span>

                <input
                  name="name"
                  placeholder="Full name"
                  value={form.name}
                  onChange={updateField}
                  required
                />

                <input
                  name="email"
                  type="email"
                  placeholder="Email address"
                  value={form.email}
                  onChange={updateField}
                  required
                />

                <input
                  name="phone"
                  placeholder="Phone"
                  value={form.phone}
                  onChange={updateField}
                  required
                />
              </section>

              <section>
                <span className="step">02 — SHIPPING ADDRESS</span>

                <div className="two">
                  <input
                    name="cep"
                    placeholder="CEP"
                    value={form.cep}
                    onChange={updateField}
                    required
                  />

                  <button
                    type="button"
                    className="cep-button"
                    onClick={calculateShipping}
                  >
                    CALCULATE SHIPPING
                  </button>
                </div>

                <input
                  name="address"
                  placeholder="Street"
                  value={form.address}
                  onChange={updateField}
                  required
                />

                <div className="two">
                  <input
                    name="number"
                    placeholder="Number"
                    value={form.number}
                    onChange={updateField}
                    required
                  />

                  <input
                    name="complement"
                    placeholder="Complement (optional)"
                    value={form.complement}
                    onChange={updateField}
                  />
                </div>

                <input
                  name="neighborhood"
                  placeholder="Neighborhood"
                  value={form.neighborhood}
                  onChange={updateField}
                  required
                />

                <div className="two">
                  <input
                    name="city"
                    placeholder="City"
                    value={form.city}
                    onChange={updateField}
                    required
                  />

                  <input
                    name="state"
                    placeholder="State"
                    value={form.state}
                    onChange={updateField}
                    required
                  />
                </div>
              </section>

              <section>
                <span className="step">03 — PAYMENT METHOD</span>

                <button
                  type="button"
                  className={`payment ${payment === 'pix' ? 'selected' : ''}`}
                  onClick={() => setPayment('pix')}
                >
                  <span>PIX</span>
                  <small>Instant payment</small>
                  <b>{payment === 'pix' ? '✓' : '○'}</b>
                </button>

                <button
                  type="button"
                  className={`payment ${payment === 'card' ? 'selected' : ''}`}
                  onClick={() => setPayment('card')}
                >
                  <span>CREDIT CARD</span>
                  <small>Credit card installments</small>
                  <b>{payment === 'card' ? '✓' : '○'}</b>
                </button>

                <p className="notice">
                  O pagamento ainda não está ativo. Nesta etapa, apenas
                  registraremos seu pedido.
                </p>
              </section>
            </div>

            <aside>
              <h2>YOUR ORDER</h2>

              {cart.map((item) => (
                <div
                  className="item"
                  key={`${item.id}-${item.size}-${item.color}`}
                >
                  <img src={item.image} alt={item.name} />

                  <div>
                    <strong>{item.name}</strong>
                    <small>
                      {item.color} / {item.size}
                    </small>
                    <small>QTY: {item.quantity}</small>
                  </div>

                  <span>{formatPrice(item.price * item.quantity)}</span>
                </div>
              ))}

              <div className="total">
                <span>SUBTOTAL</span>
                <strong>{formatPrice(subtotal)}</strong>
              </div>

              <div className="total">
                <span>SHIPPING</span>
                <span>
                  {shipping === null
                    ? 'CALCULATED LATER'
                    : formatPrice(shipping)}
                </span>
              </div>

              <div className="grand-total">
                <span>TOTAL</span>
                <strong>{formatPrice(subtotal + (shipping || 0))}</strong>
              </div>

              <button type="submit" className="finish" disabled={submitting}>
                {submitting ? 'REGISTERING ORDER...' : 'REGISTER ORDER ↗'}
              </button>

              <a href="/carrinho" className="back">
                BACK TO BAG
              </a>
            </aside>
          </div>
        </form>

        <footer>TOOCURTY — MADE TO BE DIFFERENT.</footer>
      </main>

      <style jsx global>{`
        * { box-sizing: border-box; }

        body {
          margin: 0;
          background: #f8f7f2;
          color: #202f65;
          font-family: Arial, Helvetica, sans-serif;
        }

        button, input { font-family: inherit; }

        .checkout { padding: 0 7%; }

        .checkout header {
          height: 85px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid #e9e7df;
        }

        .logo {
          font-size: 23px;
          font-weight: bold;
          letter-spacing: 1px;
          text-decoration: none;
          color: #202f65;
        }

        .checkout header span, .step {
          font-size: 10px;
          letter-spacing: 1.5px;
        }

        .checkout > h1 {
          font-size: clamp(42px, 7vw, 70px);
          letter-spacing: -4px;
          margin: 55px 0 40px;
        }

        .checkout > h1 span { color: #9a273d; }

        .layout {
          display: grid;
          grid-template-columns: 1.5fr 0.9fr;
          gap: 65px;
          align-items: start;
        }

        .sections section {
          margin-bottom: 45px;
          padding-bottom: 35px;
          border-bottom: 1px solid #deddd5;
        }

        .step {
          display: block;
          margin-bottom: 25px;
          font-weight: bold;
        }

        .sections input {
          width: 100%;
          padding: 16px;
          margin-bottom: 13px;
          border: 1px solid #deddd5;
          background: white;
          outline-color: #202f65;
          font-size: 12px;
          color: #202f65;
        }

        .two {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .cep-button {
          height: 47px;
          border: 1px solid #202f65;
          background: transparent;
          color: #202f65;
          font-size: 9px;
          letter-spacing: 1px;
          cursor: pointer;
          margin-bottom: 13px;
        }

        .payment {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 7px;
          width: 100%;
          padding: 20px;
          margin-bottom: 12px;
          background: white;
          border: 1px solid #deddd5;
          color: #202f65;
          cursor: pointer;
          text-align: left;
        }

        .payment.selected {
          border: 1px solid #202f65;
          background: #f0f0ed;
        }

        .payment span {
          font-size: 11px;
          font-weight: bold;
          letter-spacing: 1px;
        }

        .payment small {
          font-size: 10px;
          color: #888;
        }

        .payment b {
          position: absolute;
          right: 20px;
          top: 25px;
        }

        .notice {
          font-size: 10px;
          line-height: 1.7;
          color: #888;
          margin-top: 20px;
        }

        aside {
          background: #eeece5;
          padding: 27px;
        }

        aside h2 {
          font-size: 12px;
          letter-spacing: 1.5px;
          margin: 0 0 25px;
        }

        .item {
          display: grid;
          grid-template-columns: 65px 1fr auto;
          gap: 12px;
          margin-bottom: 20px;
          align-items: start;
        }

        .item img {
          width: 65px;
          height: 80px;
          object-fit: cover;
        }

        .item strong, .item small {
          display: block;
          font-size: 10px;
          margin-bottom: 8px;
        }

        .item small { color: #777; }

        .item > span {
          font-size: 10px;
          white-space: nowrap;
        }

        .total, .grand-total {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          padding: 17px 0;
          border-top: 1px solid #d6d4cb;
          font-size: 10px;
        }

        .grand-total {
          font-size: 12px;
          align-items: center;
        }

        .grand-total strong { font-size: 19px; }

        .finish {
          width: 100%;
          padding: 19px 10px;
          background: #202f65;
          color: white;
          border: none;
          font-size: 10px;
          letter-spacing: 1px;
          cursor: pointer;
          margin-top: 15px;
        }

        .finish:disabled {
          opacity: 0.6;
          cursor: wait;
        }

        .back {
          display: block;
          text-align: center;
          font-size: 9px;
          letter-spacing: 1px;
          margin-top: 20px;
          text-decoration: underline;
          color: #202f65;
        }

        .checkout footer {
          text-align: center;
          padding: 50px 0 30px;
          font-size: 9px;
          letter-spacing: 1.5px;
        }

        @media(max-width: 750px) {
          .checkout { padding: 0 5%; }
          .layout { grid-template-columns: 1fr; gap: 25px; }
          .checkout > h1 { margin-top: 40px; }
          aside { padding: 20px; }
          .two { grid-template-columns: 1fr 1fr; }
        }

        @media(max-width: 380px) {
          .two { grid-template-columns: 1fr; gap: 0; }
        }
      `}</style>
    </>
  );
}

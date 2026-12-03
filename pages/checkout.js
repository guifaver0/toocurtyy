import Head from 'next/head';
import { useEffect, useState, useRef } from 'react';

const PRODUCTION_DAYS = 15;

function totalDeliveryDays(shipping) {
  return PRODUCTION_DAYS + Number(shipping.delivery_time);
}

export default function Checkout() {
  const [cart, setCart] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [payment, setPayment] = useState('pix');
  const [shipping, setShipping] = useState(null);
  const [shippingOptions, setShippingOptions] = useState([]);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingError, setShippingError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState(null);

  const shippingRequest = useRef(0);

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
    (total, item) =>
      total + Number(item.price) * Number(item.quantity),
    0
  );

  const totalQuantity = cart.reduce(
    (total, item) => total + Number(item.quantity),
    0
  );

  const shippingPrice = shipping ? Number(shipping.price) : 0;
  const grandTotal = subtotal + shippingPrice;

  const formatPrice = (value) =>
    Number(value).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    });

  function updateField(event) {
    const { name, value } = event.target;

    if (name === 'cep') {
      const digits = value.replace(/\D/g, '').slice(0, 8);

      const formatted = digits.replace(
        /^(\d{5})(\d)/,
        '$1-$2'
      );

      shippingRequest.current += 1;

      setShipping(null);
      setShippingOptions([]);
      setShippingError('');
      setShippingLoading(false);

      setForm((previous) => ({
        ...previous,
        cep: formatted,
        address: '',
        neighborhood: '',
        city: '',
        state: '',
      }));

      return;
    }

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function calculateShipping() {
    const cep = form.cep.replace(/\D/g, '');

    if (cep.length !== 8) {
      setShippingError('Informe um CEP válido.');
      return;
    }

    if (totalQuantity < 1) {
      setShippingError('Seu carrinho está vazio.');
      return;
    }

    const requestId = ++shippingRequest.current;

    setShippingLoading(true);
    setShippingError('');
    setShipping(null);
    setShippingOptions([]);

    try {
      // Consulta o endereço pelo ViaCEP
      const cepResponse = await fetch(
        `https://viacep.com.br/ws/${cep}/json/`
      );

      if (!cepResponse.ok) {
        throw new Error('Erro ao consultar CEP.');
      }

      const cepData = await cepResponse.json();

      if (cepData.erro) {
        throw new Error('CEP não encontrado.');
      }

      if (requestId !== shippingRequest.current) return;

      setForm((previous) => ({
        ...previous,
        address: cepData.logradouro || '',
        neighborhood: cepData.bairro || '',
        city: cepData.localidade || '',
        state: cepData.uf || '',
      }));

      // Consulta o frete pelo backend
      const shippingResponse = await fetch('/api/shipping', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cep,
          quantity: totalQuantity,
        }),
      });

      const shippingData = await shippingResponse.json();

      if (requestId !== shippingRequest.current) return;

      if (!shippingResponse.ok) {
        throw new Error(
          shippingData.error || 'Erro ao calcular frete.'
        );
      }

      if (!Array.isArray(shippingData.options)) {
        throw new Error('Resposta inválida do serviço de frete.');
      }

      const options = shippingData.options
        .filter(
          (option) =>
            Number.isFinite(Number(option.price)) &&
            Number(option.price) >= 0 &&
            option.delivery_time != null &&
            String(option.delivery_time).trim() !== '' &&
            Number.isInteger(Number(option.delivery_time)) &&
            Number(option.delivery_time) >= 0
        )
        .sort((a, b) => Number(a.price) - Number(b.price));

      if (options.length === 0) {
        throw new Error(
          'Nenhuma opção de entrega disponível para este CEP.'
        );
      }

      setShippingOptions(options);
      setShipping(null);

    } catch (error) {
      if (requestId !== shippingRequest.current) return;

      console.error('Erro ao calcular frete:', error);

      setShippingError(
        error.message || 'Não foi possível calcular o frete.'
      );
    } finally {
      if (requestId === shippingRequest.current) {
        setShippingLoading(false);
      }
    }
  }

  async function finishOrder(event) {
    event.preventDefault();

    if (submitting || shippingLoading) return;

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

    if (!shipping) {
      alert('Calcule e selecione uma opção de frete.');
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
          payment_method:
            payment === 'card' ? 'credit_card' : 'pix',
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

      setOrderResult({
        ...result,
        shippingEstimate: shipping,
      });

      setCart([]);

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
              <strong>
                {formatPrice(orderResult.total)}
              </strong>
            </p>

            {orderResult.shippingEstimate && (
              <>
                <p>
                  TRANSPORTADORA:{' '}
                  <strong>
                    {orderResult.shippingEstimate.company}
                    {' — '}
                    {orderResult.shippingEstimate.name}
                  </strong>
                </p>

                <p>
                  FRETE ESTIMADO:{' '}
                  <strong>
                    {formatPrice(
                      orderResult.shippingEstimate.price
                    )}
                  </strong>
                </p>

                <p>
                  PRODUÇÃO:{' '}
                  <strong>
                    Até {PRODUCTION_DAYS} dias úteis
                  </strong>
                </p>

                <p>
                  TRANSPORTE:{' '}
                  <strong>
                    {orderResult.shippingEstimate.delivery_time}
                    {' dias úteis'}
                  </strong>
                </p>

                <p>
                  PRAZO TOTAL ESTIMADO:{' '}
                  <strong>
                    Até {totalDeliveryDays(
                      orderResult.shippingEstimate
                    )} dias úteis
                  </strong>
                </p>

                <p>
                  TOTAL ESTIMADO:{' '}
                  <strong>
                    {formatPrice(
                      Number(orderResult.total) +
                      Number(orderResult.shippingEstimate.price)
                    )}
                  </strong>
                </p>
              </>
            )}

            <p>
              PAGAMENTO: <strong>PENDENTE</strong>
            </p>
          </div>

          <div className="production-message">
            <strong>MADE TO ORDER.</strong>

            <p>
              Nossas peças são produzidas especialmente
              para você. O prazo de entrega inclui até
              {' '}{PRODUCTION_DAYS} dias úteis de produção,
              além do prazo da transportadora, contados
              a partir da confirmação do pagamento.
            </p>
          </div>

          <p className="pending">
            O frete exibido é uma cotação e ainda não foi
            registrado no pedido. O pagamento também não está
            ativo. Seu pedido ainda não está confirmado como pago.
          </p>

          <a href="/">RETURN TO STORE ↗️</a>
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
            box-sizing: border-box;
            width: 100%;
            max-width: 400px;
            margin: 25px 0;
            padding: 20px;
            background: #eeece5;
            text-align: left;
            font-size: 12px;
          }

          .production-message {
            box-sizing: border-box;
            width: 100%;
            max-width: 400px;
            padding: 18px;
            background: #eeece5;
            border-left: 3px solid #202f65;
            text-align: left;
          }

          .production-message strong {
            font-size: 11px;
            letter-spacing: 1px;
          }

          .production-message p {
            font-size: 11px;
            line-height: 1.7;
            margin: 8px 0 0;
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
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1"
        />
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
          <fieldset disabled={submitting}>
            <div className="layout">
              <div className="sections">

                <section>
                  <span className="step">
                    01 — CONTACT INFORMATION
                  </span>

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
                  <span className="step">
                    02 — SHIPPING ADDRESS
                  </span>

                  <div className="two">
                    <input
                      name="cep"
                      placeholder="CEP"
                      inputMode="numeric"
                      maxLength={9}
                      value={form.cep}
                      onChange={updateField}
                      required
                    />

                    <button
                      type="button"
                      className="cep-button"
                      onClick={calculateShipping}
                      disabled={shippingLoading}
                    >
                      {shippingLoading
                        ? 'CALCULATING...'
                        : 'CALCULATE SHIPPING'}
                    </button>
                  </div>

                  {shippingError && (
                    <p className="shipping-error" role="alert">
                      {shippingError}
                    </p>
                  )}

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
                  <span className="step">
                    03 — SHIPPING METHOD
                  </span>

                  <div className="production-notice">
                    <strong>MADE TO ORDER.</strong>

                    <p>
                      Nossas peças são produzidas especialmente
                      para você. O prazo de entrega inclui até
                      {' '}{PRODUCTION_DAYS} dias úteis de produção,
                      além do prazo da transportadora, contados
                      a partir da confirmação do pagamento.
                    </p>
                  </div>

                  {shippingLoading && (
                    <p className="notice">
                      Consultando transportadoras...
                    </p>
                  )}

                  {!shippingLoading &&
                    shippingOptions.length === 0 && (
                      <p className="notice">
                        Informe seu CEP e calcule o frete
                        para visualizar as opções de entrega.
                      </p>
                    )}

                  <div className="shipping-options">
                    {shippingOptions.map((option, index) => (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={shipping?.id === option.id}
                        className={`shipping-option ${
                          shipping?.id === option.id
                            ? 'selected'
                            : ''
                        }`}
                        onClick={() => setShipping(option)}
                      >
                        <div className="shipping-info">
                          <strong>{option.company}</strong>

                          <span>{option.name}</span>

                          <small className="delivery-deadline">
                            Entrega em até{' '}
                            {totalDeliveryDays(option)} dias úteis
                          </small>

                          <small>
                            {PRODUCTION_DAYS} dias úteis de produção
                            {' + '}
                            {option.delivery_time} de transporte
                          </small>

                          {index === 0 && (
                            <span className="cheapest">
                              LOWEST PRICE
                            </span>
                          )}
                        </div>

                        <div className="shipping-value">
                          <strong>
                            {formatPrice(option.price)}
                          </strong>

                          <b>
                            {shipping?.id === option.id
                              ? '✓'
                              : '○'}
                          </b>
                        </div>
                      </button>
                    ))}
                  </div>

                  {shipping && (
                    <p className="shipping-selected">
                      ✓ Frete selecionado: {shipping.company}
                      {' — '}
                      {shipping.name}
                      <br />
                      Entrega estimada em até{' '}
                      {totalDeliveryDays(shipping)} dias úteis.
                    </p>
                  )}
                </section>

                <section>
                  <span className="step">
                    04 — PAYMENT METHOD
                  </span>

                  <button
                    type="button"
                    className={`payment ${
                      payment === 'pix' ? 'selected' : ''
                    }`}
                    onClick={() => setPayment('pix')}
                  >
                    <span>PIX</span>
                    <small>Instant payment</small>

                    <b>{payment === 'pix' ? '✓' : '○'}</b>
                  </button>

                  <button
                    type="button"
                    className={`payment ${
                      payment === 'card' ? 'selected' : ''
                    }`}
                    onClick={() => setPayment('card')}
                  >
                    <span>CREDIT CARD</span>
                    <small>Credit card installments</small>

                    <b>{payment === 'card' ? '✓' : '○'}</b>
                  </button>

                  <p className="notice">
                    O pagamento ainda não está ativo.
                    Nesta etapa, apenas registraremos
                    seu pedido para teste.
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

                    <span>
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </div>
                ))}

                <div className="total">
                  <span>SUBTOTAL</span>

                  <strong>{formatPrice(subtotal)}</strong>
                </div>

                <div className="total">
                  <span>SHIPPING</span>

                  <span>
                    {shippingLoading
                      ? 'CALCULATING...'
                      : shipping
                      ? formatPrice(shippingPrice)
                      : 'NOT SELECTED'}
                  </span>
                </div>

                {shipping && (
                  <div className="shipping-summary">
                    <strong>
                      {shipping.company} — {shipping.name}
                    </strong>

                    <small>
                      Produção: até {PRODUCTION_DAYS} dias úteis
                    </small>

                    <small>
                      Transporte: {shipping.delivery_time} dias úteis
                    </small>

                    <div className="delivery-summary">
                      <span>PRAZO TOTAL ESTIMADO</span>

                      <strong>
                        Até {totalDeliveryDays(shipping)} dias úteis
                      </strong>

                      <small>
                        Após a confirmação do pagamento.
                      </small>
                    </div>
                  </div>
                )}

                <div className="grand-total">
                  <span>
                    {shipping
                      ? 'ESTIMATED TOTAL'
                      : 'TOTAL WITHOUT SHIPPING'}
                  </span>

                  <strong>{formatPrice(grandTotal)}</strong>
                </div>

                <button
                  type="submit"
                  className="finish"
                  disabled={
                    submitting ||
                    shippingLoading ||
                    !shipping
                  }
                >
                  {submitting
                    ? 'REGISTERING ORDER...'
                    : 'REGISTER ORDER ↗️'}
                </button>

                {!shipping && (
                  <p className="checkout-warning">
                    Selecione uma opção de entrega
                    para continuar.
                  </p>
                )}

                <a href="/carrinho" className="back">
                  BACK TO BAG
                </a>
              </aside>
            </div>
          </fieldset>
        </form>

        <footer>
          TOOCURTY — MADE TO BE DIFFERENT.
        </footer>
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

        button, input {
          font-family: inherit;
        }

        fieldset {
          border: 0;
          padding: 0;
          margin: 0;
          min-width: 0;
        }

        .checkout {
          padding: 0 7%;
        }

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

        .checkout > h1 span {
          color: #9a273d;
        }

        .layout {
          display: grid;
          grid-template-columns: 1.5fr 0.9fr;
          gap: 65px;
          align-items: start;
        }

        .sections {
          min-width: 0;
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
          min-width: 0;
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

        .cep-button:hover:not(:disabled) {
          background: #202f65;
          color: white;
        }

        .cep-button:disabled {
          opacity: 0.6;
          cursor: wait;
        }

        .shipping-error {
          color: #9a273d;
          font-size: 11px;
          line-height: 1.6;
          margin: 0 0 15px;
        }

        .production-notice {
          background: #eeece5;
          border-left: 3px solid #202f65;
          padding: 18px;
          margin-bottom: 20px;
          color: #202f65;
        }

        .production-notice strong {
          font-size: 11px;
          letter-spacing: 1.5px;
        }

        .production-notice p {
          font-size: 11px;
          line-height: 1.8;
          margin: 8px 0 0;
        }

        .shipping-options {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .shipping-option {
          width: 100%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          background: white;
          border: 1px solid #deddd5;
          padding: 18px;
          color: #202f65;
          cursor: pointer;
          text-align: left;
          transition: background 0.2s, border-color 0.2s;
        }

        .shipping-option:hover {
          border-color: #202f65;
        }

        .shipping-option.selected {
          border-color: #202f65;
          background: #f0f0ed;
        }

        .shipping-info {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .shipping-info strong {
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .shipping-info span {
          font-size: 11px;
        }

        .shipping-info small {
          color: #777;
          font-size: 10px;
        }

        .shipping-info .delivery-deadline {
          color: #202f65;
          font-weight: bold;
          font-size: 11px;
        }

        .shipping-info .cheapest {
          align-self: flex-start;
          background: #202f65;
          color: white;
          font-size: 8px;
          padding: 5px 7px;
          letter-spacing: 1px;
          margin-top: 4px;
        }

        .shipping-value {
          display: flex;
          align-items: center;
          gap: 14px;
          white-space: nowrap;
        }

        .shipping-value strong {
          font-size: 12px;
        }

        .shipping-value b {
          font-size: 15px;
        }

        .shipping-selected {
          font-size: 11px;
          color: #202f65;
          margin-top: 15px;
          line-height: 1.6;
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
          min-width: 0;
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

        .item small {
          color: #777;
        }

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

        .shipping-summary {
          display: flex;
          flex-direction: column;
          gap: 5px;
          padding-bottom: 15px;
          font-size: 10px;
        }

        .shipping-summary small {
          color: #777;
          font-size: 10px;
        }

        .delivery-summary {
          display: flex;
          flex-direction: column;
          gap: 7px;
          padding: 14px;
          margin-top: 10px;
          border: 1px solid #d6d4cb;
          background: #f8f7f2;
        }

        .delivery-summary span {
          font-size: 9px;
          letter-spacing: 1px;
        }

        .delivery-summary strong {
          font-size: 13px;
          color: #202f65;
        }

        .delivery-summary small {
          font-size: 10px;
          line-height: 1.5;
        }

        .grand-total {
          font-size: 12px;
          align-items: center;
        }

        .grand-total strong {
          font-size: 19px;
          white-space: nowrap;
        }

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
          opacity: 0.5;
          cursor: not-allowed;
        }

        .checkout-warning {
          text-align: center;
          font-size: 10px;
          color: #777;
          line-height: 1.6;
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
          .checkout {
            padding: 0 5%;
          }

          .layout {
            grid-template-columns: 1fr;
            gap: 25px;
          }

          .checkout > h1 {
            margin-top: 40px;
          }

          aside {
            padding: 20px;
          }

          .two {
            grid-template-columns: 1fr 1fr;
          }
        }

        @media(max-width: 380px) {
          .two {
            grid-template-columns: 1fr;
            gap: 0;
          }

          .shipping-option {
            padding: 13px;
          }

          .shipping-value {
            gap: 8px;
          }
        }
      `}</style>
    </>
  );
}
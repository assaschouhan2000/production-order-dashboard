const express = require('express');
const { NotFoundError } = require('../shared/errors');
const {
  parseListQuery,
  parseNewOrder,
  parseOrderChange,
  positiveInteger,
} = require('./orderValidation');

function orderId(req) {
  const id = positiveInteger(req.params.id);
  if (!id) throw new NotFoundError(`Order ${req.params.id} doesn't exist.`);
  return id;
}

function createOrderRouter({ orderService, getToday }) {
  const router = express.Router();

  router.get('/', (req, res) => {
    res.json(orderService.listOrders(parseListQuery(req.query)));
  });

  router.post('/', (req, res) => {
    const order = orderService.createOrder(parseNewOrder(req.body, getToday()), req.user.sub);
    res.status(201).json({ data: order });
  });

  router.patch('/:id', (req, res) => {
    const change = parseOrderChange(req.body);
    res.json({ data: orderService.changeOrder(orderId(req), change, req.user.sub) });
  });

  router.get('/:id/activity', (req, res) => {
    res.json({ data: orderService.listActivity(orderId(req)) });
  });

  return router;
}

module.exports = { createOrderRouter };

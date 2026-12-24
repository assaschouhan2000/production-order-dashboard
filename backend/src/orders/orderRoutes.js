const express = require('express');
const { NotFoundError } = require('../shared/errors');
const {
  parseListQuery,
  parseNewOrder,
  parseStatusUpdate,
  positiveInteger,
} = require('./orderValidation');

function createOrderRouter({ orderService, getToday }) {
  const router = express.Router();

  router.get('/', (req, res) => {
    res.json(orderService.listOrders(parseListQuery(req.query)));
  });

  router.post('/', (req, res) => {
    const order = orderService.createOrder(parseNewOrder(req.body, getToday()));
    res.status(201).json({ data: order });
  });

  router.patch('/:id', (req, res) => {
    const id = positiveInteger(req.params.id);
    if (!id) throw new NotFoundError(`Order ${req.params.id} doesn't exist.`);
    res.json({ data: orderService.changeStatus(id, parseStatusUpdate(req.body)) });
  });

  return router;
}

module.exports = { createOrderRouter };

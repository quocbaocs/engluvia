import type { APIRoute } from 'astro';
import { TEMPLATE } from '../../lib/question-csv';

export const GET: APIRoute = () =>
  new Response('﻿' + TEMPLATE, { headers: { 'Content-Type': 'text/csv; charset=UTF-8', 'Content-Disposition': 'attachment; filename=engluvia-questions-sample.csv' } });

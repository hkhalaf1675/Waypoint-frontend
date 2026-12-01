import type { SectionEntry, SectionField } from '../api-types';
import { FIELD_AGGREGATES, computeNamedAggregate, type FieldAggregate } from './aggregate';

/**
 * Mirrors Waypoint-backend's src/modules/sections/operation-expression.ts grammar
 * and semantic checks by hand (same convention as field-schema.ts/field-schema.builder.ts)
 * so a formula that passes here is guaranteed to pass the server's validation too.
 * This half also evaluates, since aggregation happens client-side against
 * already-fetched entries -- the backend only ever validates and stores the text.
 *
 *   expression := term (('+' | '-') term)*
 *   term       := factor (('*' | '/') factor)*
 *   factor     := '-' factor | number | call | '(' expression ')'
 *   call       := ident '(' ident ')'        // e.g. sum(income)
 */
export class OperationExpressionError extends Error {}

type TokenType = 'number' | 'ident' | '+' | '-' | '*' | '/' | '(' | ')' | 'eof';
interface Token {
  type: TokenType;
  value: string;
}

type Node =
  | { kind: 'number'; value: number }
  | { kind: 'call'; fn: FieldAggregate; fieldKey: string }
  | { kind: 'unary'; op: '-'; operand: Node }
  | { kind: 'binary'; op: '+' | '-' | '*' | '/'; left: Node; right: Node };

function tokenize(expression: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expression.length) {
    const ch = expression[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ('+-*/()'.includes(ch)) {
      tokens.push({ type: ch as TokenType, value: ch });
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < expression.length && /[0-9.]/.test(expression[j])) j++;
      const raw = expression.slice(i, j);
      if (!/^\d+(\.\d+)?$/.test(raw)) {
        throw new OperationExpressionError(`"${raw}" is not a valid number in the formula.`);
      }
      tokens.push({ type: 'number', value: raw });
      i = j;
      continue;
    }
    if (/[a-z]/.test(ch)) {
      let j = i;
      while (j < expression.length && /[a-z0-9_]/.test(expression[j])) j++;
      tokens.push({ type: 'ident', value: expression.slice(i, j) });
      i = j;
      continue;
    }
    throw new OperationExpressionError(`Unexpected character "${ch}" in the formula.`);
  }
  tokens.push({ type: 'eof', value: '' });
  return tokens;
}

class Parser {
  private pos = 0;
  constructor(
    private readonly tokens: Token[],
    private readonly fieldsByKey: Map<string, SectionField>,
  ) {}

  private peek(): Token {
    return this.tokens[this.pos];
  }

  private advance(): Token {
    return this.tokens[this.pos++];
  }

  private expect(type: TokenType): Token {
    const token = this.peek();
    if (token.type !== type) {
      throw new OperationExpressionError(`Expected "${type}" but found "${token.value || 'end of formula'}".`);
    }
    return this.advance();
  }

  parse(): Node {
    const node = this.expression();
    this.expect('eof');
    return node;
  }

  private expression(): Node {
    let node = this.term();
    while (this.peek().type === '+' || this.peek().type === '-') {
      const op = this.advance().type as '+' | '-';
      node = { kind: 'binary', op, left: node, right: this.term() };
    }
    return node;
  }

  private term(): Node {
    let node = this.factor();
    while (this.peek().type === '*' || this.peek().type === '/') {
      const op = this.advance().type as '*' | '/';
      node = { kind: 'binary', op, left: node, right: this.factor() };
    }
    return node;
  }

  private factor(): Node {
    const token = this.peek();
    if (token.type === '-') {
      this.advance();
      return { kind: 'unary', op: '-', operand: this.factor() };
    }
    if (token.type === 'number') {
      this.advance();
      return { kind: 'number', value: Number(token.value) };
    }
    if (token.type === '(') {
      this.advance();
      const node = this.expression();
      this.expect(')');
      return node;
    }
    if (token.type === 'ident') {
      return this.call();
    }
    throw new OperationExpressionError(`Expected a number, a field function or "(" but found "${token.value || 'end of formula'}".`);
  }

  private call(): Node {
    const fn = this.expect('ident').value;
    if (!(FIELD_AGGREGATES as readonly string[]).includes(fn)) {
      throw new OperationExpressionError(`"${fn}" is not a known function; use one of: ${FIELD_AGGREGATES.join(', ')}.`);
    }
    this.expect('(');
    const fieldToken = this.expect('ident');
    const field = this.fieldsByKey.get(fieldToken.value);
    if (!field) {
      throw new OperationExpressionError(`"${fieldToken.value}" is not a field on this section.`);
    }
    if (fn !== 'count' && field.fieldType !== 'number' && field.fieldType !== 'currency') {
      throw new OperationExpressionError(`"${fn}(${fieldToken.value})" needs a number or currency field, not ${field.fieldType}.`);
    }
    this.expect(')');
    return { kind: 'call', fn: fn as FieldAggregate, fieldKey: fieldToken.value };
  }
}

function parse(expression: string, fields: SectionField[]): Node {
  if (!expression.trim()) {
    throw new OperationExpressionError('A formula cannot be empty.');
  }
  const fieldsByKey = new Map(fields.map((f) => [f.key, f]));
  return new Parser(tokenize(expression), fieldsByKey).parse();
}

/** Throws OperationExpressionError naming the exact problem if invalid; returns
 * nothing (void) on success, for use as an inline form validator. */
export function validateOperationExpression(expression: string, fields: SectionField[]): void {
  parse(expression, fields);
}

function evaluateNode(node: Node, entries: SectionEntry[], fieldsByKey: Map<string, SectionField>): number {
  switch (node.kind) {
    case 'number':
      return node.value;
    case 'unary':
      return -evaluateNode(node.operand, entries, fieldsByKey);
    case 'call': {
      const field = fieldsByKey.get(node.fieldKey)!;
      return computeNamedAggregate(entries, field, node.fn) ?? 0;
    }
    case 'binary': {
      const left = evaluateNode(node.left, entries, fieldsByKey);
      const right = evaluateNode(node.right, entries, fieldsByKey);
      switch (node.op) {
        case '+':
          return left + right;
        case '-':
          return left - right;
        case '*':
          return left * right;
        case '/':
          return left / right; // division by zero -> Infinity/NaN, rendered as an em dash by the caller
      }
    }
  }
}

/** Parses and evaluates `expression` against `entries`. Throws
 * OperationExpressionError if the formula is invalid; returns NaN/Infinity (never
 * throws) on a runtime division by zero -- callers render that as an em dash, same
 * as a field aggregate with no data. */
export function evaluateOperationExpression(expression: string, entries: SectionEntry[], fields: SectionField[]): number {
  const node = parse(expression, fields);
  const fieldsByKey = new Map(fields.map((f) => [f.key, f]));
  return evaluateNode(node, entries, fieldsByKey);
}

import { getQuickJS, type QuickJSContext, type QuickJSRuntime, type QuickJSWASMModule } from 'quickjs-emscripten';
import type { FormField } from '../types';

let qjsPromise: Promise<QuickJSWASMModule> | null = null;
function getRuntime(): Promise<QuickJSWASMModule> {
  if (!qjsPromise) qjsPromise = getQuickJS();
  return qjsPromise;
}

export interface CalcInputs {
  fields: Record<string, FormField>;
  values: Record<string, string | string[] | boolean>;
}

/**
 * Runs a single AcroForm calculation/format/validate script in QuickJS with a
 * minimal Acrobat-compatible host shim (`this.getField`, `event.value`, `AFSimple_Calculate`,
 * `AFPercent_Format`, `AFNumber_Format`).
 *
 * Returns the (possibly mutated) event.value, or `null` if execution failed.
 *
 * Memory cap: 16 MB. Interrupt cap: 500 ms.
 */
export async function runFieldScript(script: string, fieldId: string, inputs: CalcInputs): Promise<string | number | boolean | null> {
  const qjs = await getRuntime();
  const runtime: QuickJSRuntime = qjs.newRuntime();
  runtime.setMemoryLimit(16 * 1024 * 1024);
  const deadline = Date.now() + 500;
  runtime.setInterruptHandler(() => Date.now() > deadline);

  const ctx: QuickJSContext = runtime.newContext();
  try {
    // ------- host bindings -------
    const thisObj = ctx.newObject();
    const getField = ctx.newFunction('getField', (nameHandle) => {
      const name = ctx.getString(nameHandle);
      const f = Object.values(inputs.fields).find((x) => x.name === name);
      const fieldObj = ctx.newObject();
      const value = f ? inputs.values[f.id] : undefined;
      ctx.setProp(fieldObj, 'name', ctx.newString(name));
      ctx.setProp(
        fieldObj,
        'value',
        value === undefined || value === null
          ? ctx.newString('')
          : typeof value === 'number'
            ? ctx.newNumber(value)
            : typeof value === 'boolean'
              ? value
                ? ctx.true
                : ctx.false
              : ctx.newString(Array.isArray(value) ? value.join(',') : String(value))
      );
      return fieldObj;
    });
    ctx.setProp(thisObj, 'getField', getField);
    getField.dispose();
    ctx.setProp(ctx.global, 'this', thisObj);

    // event object
    const eventObj = ctx.newObject();
    ctx.setProp(eventObj, 'value', ctx.newString(String(inputs.values[fieldId] ?? '')));
    ctx.setProp(eventObj, 'rc', ctx.true);
    ctx.setProp(ctx.global, 'event', eventObj);

    // AF* helpers
    const afSimpleCalc = ctx.newFunction('AFSimple_Calculate', (opHandle, fieldsHandle) => {
      const op = ctx.getString(opHandle);
      const namesString = ctx.getString(fieldsHandle); // comma-separated names
      const names = namesString.split(',').map((s) => s.trim());
      const nums = names
        .map((name) => {
          const f = Object.values(inputs.fields).find((x) => x.name === name);
          if (!f) return 0;
          const v = inputs.values[f.id];
          return parseFloat(String(v)) || 0;
        });
      let r = 0;
      switch (op.toUpperCase()) {
        case 'SUM':
          r = nums.reduce((a, b) => a + b, 0);
          break;
        case 'AVG':
          r = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
          break;
        case 'PRD':
          r = nums.reduce((a, b) => a * b, 1);
          break;
        case 'MIN':
          r = Math.min(...nums);
          break;
        case 'MAX':
          r = Math.max(...nums);
          break;
      }
      // mutate event.value
      const ev = ctx.getProp(ctx.global, 'event');
      ctx.setProp(ev, 'value', ctx.newString(String(r)));
      ev.dispose();
      return ctx.newNumber(r);
    });
    ctx.setProp(ctx.global, 'AFSimple_Calculate', afSimpleCalc);
    afSimpleCalc.dispose();

    const afPercentFormat = ctx.newFunction('AFPercent_Format', (decHandle) => {
      const dec = Number(ctx.dump(decHandle));
      const ev = ctx.getProp(ctx.global, 'event');
      const valHandle = ctx.getProp(ev, 'value');
      const v = parseFloat(ctx.getString(valHandle)) || 0;
      valHandle.dispose();
      const formatted = (v * 100).toFixed(isFinite(dec) ? dec : 2) + '%';
      ctx.setProp(ev, 'value', ctx.newString(formatted));
      ev.dispose();
      return ctx.undefined;
    });
    ctx.setProp(ctx.global, 'AFPercent_Format', afPercentFormat);
    afPercentFormat.dispose();

    const afNumberFormat = ctx.newFunction('AFNumber_Format', (decHandle) => {
      const dec = Number(ctx.dump(decHandle));
      const ev = ctx.getProp(ctx.global, 'event');
      const valHandle = ctx.getProp(ev, 'value');
      const v = parseFloat(ctx.getString(valHandle)) || 0;
      valHandle.dispose();
      ctx.setProp(ev, 'value', ctx.newString(v.toFixed(isFinite(dec) ? dec : 2)));
      ev.dispose();
      return ctx.undefined;
    });
    ctx.setProp(ctx.global, 'AFNumber_Format', afNumberFormat);
    afNumberFormat.dispose();

    const result = ctx.evalCode(script);
    if (result.error) {
      result.error.dispose();
      return null;
    }
    result.value.dispose();
    const ev = ctx.getProp(ctx.global, 'event');
    const valHandle = ctx.getProp(ev, 'value');
    const val = ctx.dump(valHandle);
    valHandle.dispose();
    ev.dispose();
    return val as any;
  } finally {
    ctx.dispose();
    runtime.dispose();
  }
}

import { NextResponse } from 'next/server';
import { scheduleStore } from '@/lib/scheduleStore';

export async function GET() {
  try {
    const schedules = await scheduleStore.getAll();
    return NextResponse.json({
      success: true,
      schedules,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, schedule, id, updates } = body;

    if (action === 'add' && schedule) {
      const created = await scheduleStore.add(schedule);
      const all = await scheduleStore.getAll();
      return NextResponse.json({ success: true, schedule: created, schedules: all });
    }

    if (action === 'update' && id && updates) {
      const updated = await scheduleStore.update(id, updates);
      const all = await scheduleStore.getAll();
      return NextResponse.json({ success: true, schedule: updated, schedules: all });
    }

    if (action === 'delete' && id) {
      const ok = await scheduleStore.delete(id);
      const all = await scheduleStore.getAll();
      return NextResponse.json({ success: ok, schedules: all });
    }

    if (action === 'toggle' && id) {
      const toggled = await scheduleStore.toggle(id);
      const all = await scheduleStore.getAll();
      return NextResponse.json({ success: true, schedule: toggled, schedules: all });
    }

    return NextResponse.json({ success: false, message: 'Hành động không hợp lệ' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

'use client';

import React, { useState, useEffect, type ComponentProps } from 'react';
import { useRouter } from 'next/navigation';
import { Input, Button, DatePicker, TimeInput } from '@heroui/react';
import { parseDate, Time } from '@internationalized/date';
import { todayInVietnam } from '@/lib/schedule-dates';
import { BackButton } from '@/components/BackButton';
import { MoneyField } from '@/components/MoneyField';
import { Navbar } from '@/components/Navbar';
import { createLayoutClass, createPricingClass, createScheduleClass } from '@/components/sessions/layout';
import { dateClassNames, iconSize, inputClassNames, mainClass, popoverClass, primaryButtonClass, quietIconButtonClass } from '@/components/styles';
import { PageHeader, Panel, Alert } from '@/components/ui';
import { Save, Calendar, Clock, MapPin, Hash, Users } from 'lucide-react';
import { getErrorMessage } from '@/lib/errors';
import type { AuthSessionUser } from '@/lib/auth';
import { isManager } from '@/lib/policy';
import { LABELS } from '@/lib/labels';

type PickerDate = ComponentProps<typeof DatePicker>['value'];

const toDate = (value: string) => (value ? parseDate(value) as unknown as PickerDate : null);

const toTime = (value: string) => {
  if (!value) return null;
  const [hour, minute] = value.split(':').map(Number);
  return new Time(hour, minute);
};

const fromTime = (value: { hour: number; minute: number } | null) => (value
  ? `${String(value.hour).padStart(2, '0')}:${String(value.minute).padStart(2, '0')}`
  : '');

export default function CreateSessionPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [currentUser, setCurrentUser] = useState<AuthSessionUser | null>(null);
  const isAdmin = currentUser ? isManager(currentUser) : false;

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me')
      .then((response) => response.json())
      .then((data) => {
        if (active) setCurrentUser(data.user || null);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  // Form states - initialized with default values, then populated dynamically from defaults API
  const [sessionDate, setSessionDate] = useState('');
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('20:00');
  const [venueName, setVenueName] = useState('');
  const [courtNumbers, setCourtNumbers] = useState('');
  const [targetPlayers, setTargetPlayers] = useState<number | ''>('');
  const [hourlyRate, setHourlyRate] = useState<number | ''>('');
  const [guestSurcharge, setGuestSurcharge] = useState<number | ''>('');
  const [guestFemaleSurcharge, setGuestFemaleSurcharge] = useState<number | ''>('');
  const [memberCount, setMemberCount] = useState<number>(0);

  useEffect(() => {
    const timeout = window.setTimeout(() => setSessionDate((value) => value || todayInVietnam()), 0);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/sessions/defaults')
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        if (active && data) {
          if (data.quarter) {
            if (data.quarter.defaultTargetPlayers) setTargetPlayers(data.quarter.defaultTargetPlayers);
            if (data.quarter.defaultGuestSurcharge !== undefined) setGuestSurcharge(data.quarter.defaultGuestSurcharge);
            if (data.quarter.defaultGuestFemaleSurcharge !== undefined) setGuestFemaleSurcharge(data.quarter.defaultGuestFemaleSurcharge);
            if (data.quarter.memberCount !== undefined) setMemberCount(data.quarter.memberCount);
          }
          if (data.schedule) {
            if (data.schedule.startTime) setStartTime(data.schedule.startTime);
            if (data.schedule.endTime) setEndTime(data.schedule.endTime);
            if (data.schedule.courtNumbers) setCourtNumbers(data.schedule.courtNumbers);
            if (data.schedule.targetPlayers) setTargetPlayers(data.schedule.targetPlayers);
            if (data.schedule.estimatedHourlyPrice) setHourlyRate(data.schedule.estimatedHourlyPrice);
          }
          if (data.venue) {
            if (data.venue.name) setVenueName(data.venue.name);
            if (!data.schedule?.courtNumbers && data.venue.courtNumbers) setCourtNumbers(data.venue.courtNumbers);
            if (!data.schedule?.estimatedHourlyPrice && data.venue.defaultHourlyRate) setHourlyRate(data.venue.defaultHourlyRate);
          }
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionDate: sessionDate || undefined,
          startTime: startTime || undefined,
          endTime: endTime || undefined,
          venueName: venueName.trim() || undefined,
          courtNumbers: courtNumbers.trim() || undefined,
          targetPlayers: targetPlayers === '' ? undefined : Number(targetPlayers),
          hourlyRate: hourlyRate === '' ? undefined : Number(hourlyRate),
          guestSurcharge: guestSurcharge === '' ? undefined : Number(guestSurcharge),
          guestFemaleSurcharge: guestFemaleSurcharge === '' ? undefined : Number(guestFemaleSurcharge),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi tạo buổi đánh');

      router.push(`/sessions/${data.session.id}`);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Không thể tạo buổi đánh'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <Navbar user={currentUser} />
      <main className={mainClass}>
        <BackButton href="/sessions" />
        <PageHeader
          title="Tạo Buổi Đánh Mới"
          description={`Hệ thống sẽ tự động thêm danh sách ${memberCount > 0 ? `${memberCount} ` : ''}thành viên cố định trong quý vào buổi để điểm danh`}
        />
        {error && <Alert tone="danger">{error}</Alert>}
        <form onSubmit={handleSubmit} className="min-w-0 space-y-3.5">
          <div className={createLayoutClass}>
            <Panel>
              <div className={createScheduleClass}>
                <DatePicker
                  label="Ngày đánh"
                  className="col-span-2 min-w-0"
                  labelPlacement="outside"
                  value={toDate(sessionDate)}
                  onChange={(value: { toString(): string } | null) => setSessionDate(value ? value.toString() : '')}
                  granularity="day"
                  isRequired
                  variant="bordered"
                  startContent={<Calendar size={iconSize} className="shrink-0 text-muted" />}
                  selectorButtonProps={{ className: `${quietIconButtonClass} -mr-2` }}
                  popoverProps={{ classNames: { content: popoverClass } }}
                  classNames={dateClassNames}
                />
                <TimeInput
                  label="Giờ bắt đầu"
                  labelPlacement="outside"
                  value={toTime(startTime)}
                  onChange={(value) => setStartTime(fromTime(value))}
                  hourCycle={24}
                  granularity="minute"
                  isRequired
                  variant="bordered"
                  startContent={<Clock size={iconSize} className="hidden shrink-0 text-muted sm:block" />}
                  classNames={dateClassNames}
                />
                <TimeInput
                  label="Giờ kết thúc"
                  labelPlacement="outside"
                  value={toTime(endTime)}
                  onChange={(value) => setEndTime(fromTime(value))}
                  hourCycle={24}
                  granularity="minute"
                  isRequired
                  variant="bordered"
                  startContent={<Clock size={iconSize} className="hidden shrink-0 text-muted sm:block" />}
                  classNames={dateClassNames}
                />
                <Input
                  type="text"
                  label="Địa điểm sân"
                  className="col-span-2 min-w-0"
                  labelPlacement="outside"
                  placeholder="Ví dụ: Sân Cầu Lông Kỳ Hòa"
                  value={venueName}
                  onValueChange={setVenueName}
                  isRequired
                  variant="bordered"
                  startContent={<MapPin size={iconSize} className="shrink-0 text-muted" />}
                  classNames={inputClassNames}
                />
                <Input
                  type="text"
                  label="Số sân thuê (cách nhau bởi phẩy)"
                  className="col-span-2 min-w-0 sm:col-span-1"
                  labelPlacement="outside"
                  placeholder="Ví dụ: Sân 1, Sân 2"
                  value={courtNumbers}
                  onValueChange={setCourtNumbers}
                  isRequired
                  variant="bordered"
                  startContent={<Hash size={iconSize} className="shrink-0 text-muted" />}
                  classNames={inputClassNames}
                />
                <Input
                  type="number"
                  label="Số người mục tiêu (Target)"
                  className="col-span-2 min-w-0 sm:col-span-1"
                  labelPlacement="outside"
                  placeholder="Số người"
                  value={targetPlayers === '' ? '' : String(targetPlayers)}
                  onValueChange={(val) => setTargetPlayers(val === '' ? '' : Number(val))}
                  isRequired
                  min={1}
                  variant="bordered"
                  startContent={<Users size={iconSize} className="shrink-0 text-muted" />}
                  classNames={inputClassNames}
                />
              </div>
            </Panel>
            <Panel>
              <div className={createPricingClass}>
                <div className="col-span-full min-w-0">
                  <MoneyField
                    label="Giá thuê sân / giờ (₫)"
                    placeholder="Đơn giá / giờ"
                    value={hourlyRate === '' ? '' : String(hourlyRate)}
                    onChange={(val) => setHourlyRate(val === '' ? '' : Number(val))}
                  />
                </div>
                <MoneyField
                  label={`Phụ thu khách giao lưu (₫) (${LABELS.male})`}
                  placeholder="Phụ thu khách"
                  value={guestSurcharge === '' ? '' : String(guestSurcharge)}
                  onChange={(val) => setGuestSurcharge(val === '' ? '' : Number(val))}
                />
                <MoneyField
                  label={`Phụ thu khách giao lưu (₫) (${LABELS.female})`}
                  placeholder="Phụ thu khách"
                  value={guestFemaleSurcharge === '' ? '' : String(guestFemaleSurcharge)}
                  onChange={(val) => setGuestFemaleSurcharge(val === '' ? '' : Number(val))}
                />
              </div>
            </Panel>
          </div>
          {isAdmin && (
            <div className="flex justify-end">
              <Button
                type="submit"
                isLoading={loading}
                startContent={!loading && <Save size={iconSize} />}
                className={`${primaryButtonClass} w-full sm:w-auto`}
              >
                {loading ? 'Đang tạo...' : 'Tạo Buổi Đánh'}
              </Button>
            </div>
          )}
        </form>
      </main>
    </div>
  );
}

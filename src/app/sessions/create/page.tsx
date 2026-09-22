'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Card, CardBody, Input, Button } from '@heroui/react';
import { Navbar } from '@/components/Navbar';
import { Reveal } from '@/components/motion';
import { ArrowLeft, Save, Calendar, Clock, MapPin, Hash, DollarSign, Users } from 'lucide-react';
import { getErrorMessage } from '@/lib/errors';

export default function CreateSessionPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Form states - initialized with default values, then populated dynamically from defaults API
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('20:00');
  const [venueName, setVenueName] = useState('');
  const [courtNumbers, setCourtNumbers] = useState('');
  const [targetPlayers, setTargetPlayers] = useState<number | ''>('');
  const [hourlyRate, setHourlyRate] = useState<number | ''>('');
  const [guestSurcharge, setGuestSurcharge] = useState<number | ''>('');
  const [memberCount, setMemberCount] = useState<number>(0);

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
          sessionDate,
          startTime,
          endTime,
          venueName: venueName.trim() || undefined,
          courtNumbers: courtNumbers.trim() || undefined,
          targetPlayers: targetPlayers === '' ? undefined : Number(targetPlayers),
          hourlyRate: hourlyRate === '' ? undefined : Number(hourlyRate),
          guestSurcharge: guestSurcharge === '' ? undefined : Number(guestSurcharge),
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
    <div className="club-page club-form-page min-h-screen pb-20 sm:pb-8 bg-[#FBF9F5]">
      <Navbar user={null} />

      <main className="max-w-xl mx-auto px-4 py-6 space-y-5">
        <Reveal>
          <Button
            as={Link}
            href="/sessions"
            variant="light"
            size="sm"
            startContent={<ArrowLeft size={16} />}
            className="text-xs font-semibold text-[#6B7280] hover:text-[#1A1D20] px-2 rounded-lg"
          >
            Quay lại danh sách
          </Button>
        </Reveal>

        <Reveal delay={0.05}>
          <Card className="bg-white rounded-2xl border border-[#EAE5DC] p-4 sm:p-6 shadow-xs">
            <CardBody className="gap-5">
              <div>
                <h1 className="text-xl font-extrabold text-[#1A1D20] tracking-tight">
                  Tạo Buổi Đánh Mới
                </h1>
                <p className="text-xs text-[#7E868F] mt-1">
                  Hệ thống sẽ tự động thêm danh sách {memberCount > 0 ? `${memberCount} ` : ''}thành viên cố định trong quý vào buổi để điểm danh
                </p>
              </div>

              {error && (
                <div className="p-3 bg-[#FDF4F4] border border-[#F1CECE] text-[#9B3D3D] text-xs rounded-xl">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  type="date"
                  label="Ngày đánh"
                  labelPlacement="outside"
                  value={sessionDate}
                  onValueChange={setSessionDate}
                  isRequired
                  variant="bordered"
                  radius="lg"
                  startContent={<Calendar size={16} className="text-[#8C939B]" />}
                  classNames={{
                    inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                    label: 'text-xs font-bold text-[#4B5259]',
                  }}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    type="time"
                    label="Giờ bắt đầu"
                    labelPlacement="outside"
                    value={startTime}
                    onValueChange={setStartTime}
                    isRequired
                    variant="bordered"
                    radius="lg"
                    startContent={<Clock size={16} className="text-[#8C939B]" />}
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />

                  <Input
                    type="time"
                    label="Giờ kết thúc"
                    labelPlacement="outside"
                    value={endTime}
                    onValueChange={setEndTime}
                    isRequired
                    variant="bordered"
                    radius="lg"
                    startContent={<Clock size={16} className="text-[#8C939B]" />}
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />
                </div>

                <Input
                  type="text"
                  label="Địa điểm sân"
                  labelPlacement="outside"
                  placeholder="Ví dụ: Sân Cầu Lông Kỳ Hòa"
                  value={venueName}
                  onValueChange={setVenueName}
                  isRequired
                  variant="bordered"
                  radius="lg"
                  startContent={<MapPin size={16} className="text-[#8C939B]" />}
                  classNames={{
                    inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                    label: 'text-xs font-bold text-[#4B5259]',
                  }}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    type="text"
                    label="Số sân thuê (cách nhau bởi phẩy)"
                    labelPlacement="outside"
                    placeholder="Ví dụ: Sân 1, Sân 2"
                    value={courtNumbers}
                    onValueChange={setCourtNumbers}
                    isRequired
                    variant="bordered"
                    radius="lg"
                    startContent={<Hash size={16} className="text-[#8C939B]" />}
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />

                  <Input
                    type="number"
                    label="Giá thuê sân / giờ (₫)"
                    labelPlacement="outside"
                    placeholder="Đơn giá / giờ"
                    value={hourlyRate === '' ? '' : String(hourlyRate)}
                    onValueChange={(val) => setHourlyRate(val === '' ? '' : Number(val))}
                    isRequired
                    min={0}
                    variant="bordered"
                    radius="lg"
                    startContent={<DollarSign size={16} className="text-[#8C939B]" />}
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    type="number"
                    label="Số người mục tiêu (Target)"
                    labelPlacement="outside"
                    placeholder="Số người"
                    value={targetPlayers === '' ? '' : String(targetPlayers)}
                    onValueChange={(val) => setTargetPlayers(val === '' ? '' : Number(val))}
                    isRequired
                    min={1}
                    variant="bordered"
                    radius="lg"
                    startContent={<Users size={16} className="text-[#8C939B]" />}
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />

                  <Input
                    type="number"
                    label="Phụ thu khách giao lưu (₫)"
                    labelPlacement="outside"
                    placeholder="Phụ thu khách"
                    value={guestSurcharge === '' ? '' : String(guestSurcharge)}
                    onValueChange={(val) => setGuestSurcharge(val === '' ? '' : Number(val))}
                    isRequired
                    min={0}
                    variant="bordered"
                    radius="lg"
                    startContent={<DollarSign size={16} className="text-[#8C939B]" />}
                    classNames={{
                      inputWrapper: 'border-[#E2DDD4] hover:border-[#24282D] focus-within:!border-[#24282D]',
                      label: 'text-xs font-bold text-[#4B5259]',
                    }}
                  />
                </div>

                <Button
                  type="submit"
                  color="primary"
                  size="lg"
                  isLoading={loading}
                  startContent={!loading && <Save size={16} />}
                  className="w-full font-bold rounded-xl mt-3 shadow-xs bg-[#24282D] text-[#FBF9F5] hover:bg-[#353A42]"
                >
                  {loading ? 'Đang tạo...' : 'Tạo Buổi Đánh'}
                </Button>
              </form>
            </CardBody>
          </Card>
        </Reveal>
      </main>
    </div>
  );
}

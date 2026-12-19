'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ImagePlus, LocateFixed, Save } from 'lucide-react';
import { toast } from 'sonner';
import { savePlace } from '@/actions/management';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/input';
import { Alert } from '@/components/ui/misc';
import { PLACE_CATEGORIES } from '@/lib/constants';
import { compressImage } from '@/lib/media';
import { createClient } from '@/lib/supabase/client';
import type { Place } from '@/types';

export function PlaceForm({ place, userId, redirectTo, isAdmin }: { place?: Place; userId: string; redirectTo: string; isAdmin?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [imageUrl, setImageUrl] = useState(place?.image_url ?? '');
  const [uploading, setUploading] = useState(false);
  const [coords, setCoords] = useState({ lat: place?.latitude?.toString() ?? '', lng: place?.longitude?.toString() ?? '' });
  const fileRef = useRef<HTMLInputElement>(null);

  const uploadImage = async (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return toast.error('Use a JPG, PNG or WEBP image.');
    setUploading(true);
    try {
      const blob = await compressImage(file, 1600, 0.82);
      const path = `${userId}/${crypto.randomUUID()}.jpg`;
      const supabase = createClient();
      const { error } = await supabase.storage.from('place-images').upload(path, blob, { contentType: 'image/jpeg' });
      if (error) throw error;
      setImageUrl(supabase.storage.from('place-images').getPublicUrl(path).data.publicUrl);
      toast.success('Photo uploaded.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const locate = () => {
    if (!navigator.geolocation) return toast.error('Location is not available in this browser.');
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) }),
      () => toast.error('Could not get your location.'),
    );
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const r = await savePlace(place?.id ?? null, {
            name: fd.get('name'),
            category: fd.get('category'),
            description: fd.get('description') || undefined,
            address: fd.get('address'),
            city: fd.get('city'),
            latitude: coords.lat,
            longitude: coords.lng,
            imageUrl: imageUrl || undefined,
            contactPhone: fd.get('contactPhone'),
            contactEmail: fd.get('contactEmail'),
            showContact: fd.get('showContact') === 'on',
          });
          if (!r.ok) {
            setErrors(r.fieldErrors ?? {});
            toast.error(r.error);
            return;
          }
          toast.success(place ? 'Place updated.' : isAdmin ? 'Place created.' : 'Place submitted for approval.');
          router.push(redirectTo);
          router.refresh();
        });
      }}
      className="space-y-6"
    >
      {!place && !isAdmin && (
        <Alert tone="info">New places are reviewed by an administrator before they appear publicly and can receive complaints.</Alert>
      )}
      <Card>
        <CardBody className="grid gap-5 sm:grid-cols-2">
          <Field label="Place name" htmlFor="name" error={errors.name} className="sm:col-span-2">
            <Input id="name" name="name" defaultValue={place?.name} required maxLength={120} placeholder="e.g. Green Valley PG for Men" />
          </Field>
          <Field label="Type" htmlFor="category" error={errors.category}>
            <Select id="category" name="category" defaultValue={place?.category ?? 'pg'}>
              {PLACE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="City" htmlFor="city" error={errors.city}>
            <Input id="city" name="city" defaultValue={place?.city} required maxLength={80} placeholder="e.g. Bengaluru" />
          </Field>
          <Field label="Address" htmlFor="address" error={errors.address} className="sm:col-span-2">
            <Input id="address" name="address" defaultValue={place?.address} required maxLength={300} placeholder="Building, street, area" />
          </Field>
          <Field label="Description" htmlFor="description" optional error={errors.description} className="sm:col-span-2">
            <Textarea id="description" name="description" defaultValue={place?.description ?? ''} maxLength={2000} rows={4} placeholder="Facilities, rooms, meals, timings…" />
          </Field>
          <div className="space-y-2 sm:col-span-2">
            <p className="text-sm font-semibold">Map location <span className="font-normal text-muted-foreground">(optional)</span></p>
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <Input value={coords.lat} onChange={(e) => setCoords((c) => ({ ...c, lat: e.target.value }))} placeholder="Latitude e.g. 12.9116" aria-label="Latitude" aria-invalid={Boolean(errors.latitude)} />
              <Input value={coords.lng} onChange={(e) => setCoords((c) => ({ ...c, lng: e.target.value }))} placeholder="Longitude e.g. 77.6474" aria-label="Longitude" aria-invalid={Boolean(errors.longitude)} />
              <Button type="button" variant="outline" onClick={locate} className="h-11">
                <LocateFixed /> Use my location
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Tip: in Google Maps, right-click the place and click the coordinates to copy them.</p>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-5">
          <div>
            <p className="mb-2 text-sm font-semibold">Photo</p>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="aspect-video w-full overflow-hidden rounded-xl border border-border bg-muted sm:w-56">
                {imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- storage public URL
                  <img src={imageUrl} alt="Place" className="size-full object-cover" />
                ) : (
                  <div className="flex size-full items-center justify-center text-muted-foreground">
                    <ImagePlus className="size-7" />
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" loading={uploading} onClick={() => fileRef.current?.click()}>
                  {!uploading && <ImagePlus />} {imageUrl ? 'Change photo' : 'Upload photo'}
                </Button>
                {imageUrl && (
                  <Button type="button" variant="ghost" onClick={() => setImageUrl('')}>
                    Remove
                  </Button>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files?.[0] && uploadImage(e.target.files[0])} />
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Contact phone" htmlFor="contactPhone" optional error={errors.contactPhone}>
              <Input id="contactPhone" name="contactPhone" type="tel" defaultValue={place?.contact_phone ?? ''} />
            </Field>
            <Field label="Contact email" htmlFor="contactEmail" optional error={errors.contactEmail}>
              <Input id="contactEmail" name="contactEmail" type="email" defaultValue={place?.contact_email ?? ''} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium">
            <Checkbox name="showContact" defaultChecked={place?.show_contact} /> Show contact details publicly on the place page
          </label>
        </CardBody>
      </Card>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Cancel
        </Button>
        <Button type="submit" loading={pending} size="lg">
          {!pending && <Save />} {place ? 'Save changes' : isAdmin ? 'Create place' : 'Submit for approval'}
        </Button>
      </div>
    </form>
  );
}

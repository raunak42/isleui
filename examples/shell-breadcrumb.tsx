'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type FileItem, type Folder, ShellBreadcrumb } from '../components/shell-breadcrumb'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const pdf = (id: string, name: string, size: string, edited: string): FileItem => ({ id, name, kind: 'pdf', size, edited })

const img = (id: string, name: string, size: string, edited: string): FileItem => ({ id, name, kind: 'image', size, edited })

const sheet = (id: string, name: string, size: string, edited: string): FileItem => ({ id, name, kind: 'sheet', size, edited })

const root: Folder = {
  id: 'halden',
  name: 'Halden Studio',
  folders: [
    {
      id: 'clients',
      name: 'Clients',
      hue: 230,
      folders: [
        {
          id: 'harbor',
          name: 'Harbor Authority',
          hue: 200,
          folders: [
            {
              id: 'signage',
              name: 'Signage 2027',
              hue: 182,
              folders: [
                {
                  id: 'drawings',
                  name: 'Drawings',
                  hue: 250,
                  folders: [
                    { id: 'road', name: 'Road set', hue: 70, files: [pdf('r1', 'R01 Coast road approach.pdf', '2.4 MB', 'Today, 9:12'), pdf('r2', 'R02 Car park turning.pdf', '1.9 MB', 'Today, 9:05'), pdf('r3', 'R03 Ferry drop-off.pdf', '2.1 MB', 'Yesterday'), pdf('r4', 'R04 Fish market detour.pdf', '1.6 MB', 'Yesterday'), pdf('r5', 'R05 Bus station.pdf', '1.8 MB', 'Mon'), sheet('r6', 'Road set sizes.xlsx', '84 KB', 'Mon')] },
                    { id: 'walking', name: 'Walking set', hue: 150, files: [pdf('w1', 'W01 Old town gate.pdf', '1.2 MB', 'Today, 8:40'), pdf('w2', 'W02 North pier.pdf', '1.4 MB', 'Yesterday'), pdf('w3', 'W03 Customs house.pdf', '1.1 MB', 'Tue')] },
                    { id: 'maps', name: 'Maps', hue: 30, files: [img('m1', 'Harbor overview.png', '6.2 MB', 'Tue'), img('m2', 'North pier, facing south.png', '3.8 MB', 'Tue')] },
                    { id: 'lettering', name: 'Lettering tests', hue: 320 },
                  ],
                  files: [pdf('d1', 'Sign family overview.pdf', '4.1 MB', 'Today, 9:30'), pdf('d2', 'Post and panel details.pdf', '2.7 MB', 'Mon'), img('d3', 'Prototype on the north pier.jpg', '5.6 MB', 'Mon'), sheet('d4', 'Sign schedule.xlsx', '92 KB', 'Fri'), pdf('d5', 'Lighting notes.pdf', '410 KB', 'Mar 4')],
                },
                { id: 'photos', name: 'Site photos', hue: 30, files: [img('p1', 'North pier, rain.jpg', '5.1 MB', 'Mar 3'), img('p2', 'Old ferry sign.jpg', '4.4 MB', 'Mar 3'), img('p3', 'Taxi rank at dusk.jpg', '4.9 MB', 'Mar 2')] },
                { id: 'contracts', name: 'Contracts', hue: 0, files: [pdf('c1', 'Signage agreement, signed.pdf', '640 KB', 'Feb 12')] },
              ],
              files: [pdf('s1', 'Brief.pdf', '320 KB', 'Feb 20'), sheet('s2', 'Budget.xlsx', '56 KB', 'Today, 8:15'), pdf('s3', 'Bergen notes.pdf', '1.3 MB', 'Mar 1')],
            },
            { id: 'timetable', name: 'Ferry timetable 2026', hue: 260, files: [pdf('t1', 'Timetable, final.pdf', '900 KB', 'Nov 4')] },
          ],
          files: [pdf('h1', 'Contacts.pdf', '120 KB', 'Jan 9')],
        },
        { id: 'norrow', name: 'Norrow Press', hue: 352, folders: [{ id: 'autumn', name: 'Autumn list', hue: 352 }, { id: 'covers', name: 'Covers', hue: 52 }] },
        { id: 'kingsway', name: 'Kingsway Lofts', hue: 248, folders: [{ id: 'wayfinding', name: 'Wayfinding', hue: 248 }] },
        { id: 'bergen', name: 'Bergen Ferries', hue: 210 },
      ],
    },
    { id: 'studio', name: 'Studio', hue: 160, folders: [{ id: 'brand', name: 'Brand', hue: 160 }, { id: 'templates', name: 'Templates', hue: 90 }], files: [pdf('st1', 'Holiday rota.pdf', '80 KB', 'Dec 1')] },
    { id: 'archive', name: 'Archive', hue: 40 },
  ],
}

export const Demo = () => (
  <Kit>
    <div className="w-full max-w-[960px]">
      <ShellBreadcrumb root={root} start={['clients', 'harbor', 'signage', 'drawings']} className="h-[500px] max-sm:h-[580px]" />
    </div>
  </Kit>
)

import { BulletChart } from 'tally-charts'
import type { ExampleMeta } from '../types'

export const meta = {
  id: 'bullet-chart/plain',
  title: 'Billed hours per crew member, last week',
  rscSafe: true,
} satisfies ExampleMeta

const crews = [
  { crew: 'North crew', billed: 34, goal: 32 },
  { crew: 'South crew', billed: 29, goal: 32 },
  { crew: 'East crew', billed: 31.5, goal: 30 },
  { crew: 'West crew', billed: 26, goal: 30 },
  { crew: 'Service van', billed: 38, goal: 36 },
]

// A label, a value and a target, one format. Without `ranges` each row is a plain track and
// there is no key.
export default function Plain() {
  return (
    <BulletChart
      data={crews}
      label="crew"
      value="billed"
      target="goal"
      format="hours"
      title={meta.title}
      description="North, East and the service van met their weekly goal; South and West crews fell short."
    />
  )
}

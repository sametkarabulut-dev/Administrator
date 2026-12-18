import CityMap from './CityMap'
import { AgentRoute } from './AgentRoute'
import type { Answer } from './decision'
import type { Dashboard } from './routing'

export default function AgentMap({ reply }: { reply?: { data:Dashboard, result:Answer } }) {
  return <CityMap agent={map => reply && <AgentRoute map={map} {...reply}/>}/>
}

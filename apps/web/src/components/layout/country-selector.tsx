"use client";

import { Globe } from "lucide-react";
import { useQueryState } from "nuqs";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectLabel,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	COUNTRIES,
	getCountry,
	PINNED_COUNTRY_CODES,
} from "@/config/constants";
import { globalSearchParams, searchPageParams } from "@/lib/search-params";

const ALL_COUNTRIES_VALUE = "__all__";

interface CountrySelectorProps {
	allowAll?: boolean;
}

export const CountrySelector = ({ allowAll = false }: CountrySelectorProps) => {
	const [country, setCountry] = useQueryState(
		"country",
		allowAll ? searchPageParams.country : globalSearchParams.country,
	);

	const selected = country ? getCountry(country) : null;
	const pinnedCountries = PINNED_COUNTRY_CODES.map((code) =>
		getCountry(code),
	).filter(Boolean);
	const otherCountries = COUNTRIES.filter(
		(c) =>
			!PINNED_COUNTRY_CODES.includes(
				c.code as (typeof PINNED_COUNTRY_CODES)[number],
			),
	);

	const selectValue =
		allowAll && (country === "" || country === null)
			? ALL_COUNTRIES_VALUE
			: country ?? "US";

	const handleValueChange = (value: string) => {
		void setCountry(value === ALL_COUNTRIES_VALUE ? "" : value);
	};

	return (
		<Select value={selectValue} onValueChange={handleValueChange}>
			<SelectTrigger className="h-10 w-[180px]">
				<SelectValue placeholder="Select country...">
					{selected ? (
						<span className="flex items-center gap-2 truncate">
							<span>{selected.flag}</span>
							<span className="truncate">{selected.name}</span>
						</span>
					) : allowAll ? (
						<span className="flex items-center gap-2 text-muted-foreground">
							<Globe className="h-3.5 w-3.5" aria-hidden="true" />
							All Countries
						</span>
					) : null}
				</SelectValue>
			</SelectTrigger>
			<SelectContent align="end" className="w-[250px]">
				{allowAll && (
					<SelectGroup>
						<SelectItem value={ALL_COUNTRIES_VALUE}>
							<Globe className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
							All Countries
						</SelectItem>
					</SelectGroup>
				)}
				<SelectGroup>
					<SelectLabel>Popular</SelectLabel>
					{pinnedCountries.map((c) => (
						<SelectItem key={c!.code} value={c!.code}>
							<span>{c!.flag}</span>
							<span>{c!.name}</span>
							<span className="ml-auto text-muted-foreground text-xs">
								{c!.code}
							</span>
						</SelectItem>
					))}
				</SelectGroup>
				<SelectGroup>
					<SelectLabel>All Countries</SelectLabel>
					{otherCountries.map((c) => (
						<SelectItem key={c.code} value={c.code}>
							<span>{c.flag}</span>
							<span>{c.name}</span>
							<span className="ml-auto text-muted-foreground text-xs">
								{c.code}
							</span>
						</SelectItem>
					))}
				</SelectGroup>
			</SelectContent>
		</Select>
	);
};

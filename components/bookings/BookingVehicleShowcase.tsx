"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import PassengerCounter from "./PassengerCounter";
import VehicleCategorySelector from "./VehicleCategorySelector";

const exampleCategories = [
  { id: "example-sedan", name: "SEDAN", maximumPassengerCapacity: 4 },
  { id: "example-suv", name: "SUV", maximumPassengerCapacity: 6 },
  { id: "example-van", name: "VAN", maximumPassengerCapacity: 12 },
  { id: "example-minibus", name: "MINIBUS", maximumPassengerCapacity: 24 },
  { id: "example-bus", name: "BUS", maximumPassengerCapacity: 40 },
];

export default function BookingVehicleShowcase() {
  const [value, setValue] = useState("");
  const [passengers, setPassengers] = useState(2);
  const [mode, setMode] = useState("all");
  const [showError, setShowError] = useState(false);
  const types = mode === "empty" ? [] : mode === "van" ? exampleCategories.filter(type => type.name === "VAN") : exampleCategories;
  return <div className="space-y-5">
    <p className="text-base text-muted-foreground">Illustrative categories and seat limits only. These examples do not change fleet records or booking options. Increase passengers to see categories that are too small.</p>
    <div className="flex flex-wrap gap-3">
      {[{ value: "all", label: "All Example Categories" }, { value: "van", label: "Van Only" }, { value: "empty", label: "No Categories" }].map(option => <Button key={option.value} type="button" variant="outline" aria-pressed={mode === option.value} onClick={() => { setMode(option.value); setValue(""); }}>{option.label}</Button>)}
      <Button type="button" variant="quiet" aria-pressed={showError} onClick={() => setShowError(current => !current)}>Toggle Selection Error</Button>
    </div>
    <PassengerCounter value={passengers} onChange={setPassengers} />
    <VehicleCategorySelector id="showcase-vehicle" vehicleTypes={types} value={value} passengerCount={passengers} error={showError ? "Choose a vehicle category." : undefined} onChange={setValue} />
  </div>;
}
